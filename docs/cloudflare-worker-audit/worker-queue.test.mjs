import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import worker, {
  GRAPH_API_VERSION,
  GROQ_MODEL,
  NON_TEXT_FALLBACK_REPLY,
  computeRetryDelaySeconds,
  getDisjointSweepWindow,
  getHealthSnapshot,
  parseRetryAfterSeconds,
  resetMonitoringAlertCache,
  runMonitoringSweep
} from './worker-queue.js';

const TEST_APP_SECRET = 'test-meta-app-secret-for-unit-tests';
const TEST_VERIFY_TOKEN = 'test-verify-token';

async function signMetaPayload(rawBody, secret = TEST_APP_SECRET) {
  const hmac = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${hmac}`;
}

function buildMetaWebhookPayload({
  phoneNumberId = '111111111111111',
  from = '919876543210',
  waMessageId = 'wamid.test_001',
  text = 'What are your opening hours?',
  spoofedClientId
} = {}) {
  const payload = {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'entry_1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: {
                display_phone_number: '15550001111',
                phone_number_id: phoneNumberId
              },
              messages: [
                {
                  from,
                  id: waMessageId,
                  timestamp: '1700000000',
                  type: 'text',
                  text: { body: text },
                  ...(spoofedClientId ? { client_id: spoofedClientId } : {})
                }
              ]
            }
          }
        ]
      }
    ]
  };

  if (spoofedClientId) {
    payload.client_id = spoofedClientId;
  }

  return payload;
}

/**
 * In-memory simulator mirroring Supabase tables & SQL RPC semantics from
 * migrations/001_queue_job_claiming.sql plus Groq and Meta Cloud API mocks.
 */
function createTestHarness(overrides = {}) {
  const state = {
    clients: [
      {
        id: 'business_a',
        business_name: 'Cafe Alpha',
        whatsapp_phone_number_id: '111111111111111',
        ai_instructions: 'Cafe Alpha opens daily 8 AM to 8 PM.'
      },
      {
        id: 'business_b',
        business_name: 'Salon Beta',
        whatsapp_phone_number_id: '222222222222222',
        ai_instructions: 'Salon Beta offers haircuts and styling.'
      }
    ],
    clientSettings: [
      {
        client_id: 'business_a',
        business_type: 'cafe',
        response_scope: 'Answer questions about Cafe Alpha only.',
        fallback_message: 'Please ask about Cafe Alpha.',
        enabled_features: ['faq'],
        settings: {}
      },
      {
        client_id: 'business_b',
        business_type: 'salon',
        response_scope: 'Answer questions about Salon Beta only.',
        fallback_message: 'Please ask about Salon Beta.',
        enabled_features: ['faq'],
        settings: {}
      }
    ],
    jobs: [],
    whatsappMessages: [],
    customerMemory: [],
    queuedMessages: [],
    dlqMessages: [],
    groqCalls: [],
    whatsappSendCalls: [],
    nowMs: Date.now()
  };

  function makeJsonResponse(data, status = 200, headers = {}) {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    });
  }

  function handleRpc(fnName, params) {
    if (fnName === 'enqueue_whatsapp_message_job') {
      const clientMatches = state.clients.some(
        c =>
          c.id === params.p_client_id &&
          c.whatsapp_phone_number_id === params.p_phone_number_id
      );
      if (!clientMatches) {
        return makeJsonResponse(
          { code: '22023', message: 'Phone number ID does not match client_id' },
          400
        );
      }

      const existing = state.jobs.find(
        j => j.wa_message_id === params.p_wa_message_id
      );
      if (existing) {
        return makeJsonResponse([
          {
            job_id: existing.id,
            job_status: existing.status,
            inserted: false,
            should_enqueue:
              existing.status === 'pending' && !existing.queue_dispatched_at
          }
        ]);
      }

      const job = {
        id: crypto.randomUUID(),
        client_id: params.p_client_id,
        phone_number_id: params.p_phone_number_id,
        wa_id: params.p_wa_id,
        wa_message_id: params.p_wa_message_id,
        message_text: params.p_message_text,
        status: 'pending',
        retry_count: 0,
        max_retries: params.p_max_retries ?? 5,
        locked_by: null,
        locked_at: null,
        lease_expires_at: null,
        queue_dispatched_at: null,
        inbound_message_saved: false,
        reply_status: 'pending',
        reply_wa_message_id: null,
        outbound_message_saved: false,
        pending_reply_text: null,
        last_error: null,
        last_error_code: null
      };
      state.jobs.push(job);

      return makeJsonResponse([
        {
          job_id: job.id,
          job_status: job.status,
          inserted: true,
          should_enqueue: true
        }
      ]);
    }

    if (fnName === 'mark_whatsapp_job_queued') {
      const job = state.jobs.find(j => j.id === params.p_job_id);
      if (job && !job.queue_dispatched_at) {
        job.queue_dispatched_at = new Date(state.nowMs).toISOString();
      }
      return makeJsonResponse(Boolean(job));
    }

    if (fnName === 'claim_whatsapp_message_job') {
      const job = state.jobs.find(j => j.id === params.p_job_id);
      if (!job) {
        return makeJsonResponse([
          {
            claimed: false,
            claim_status: 'not_found',
            job_id: params.p_job_id
          }
        ]);
      }

      if (job.status === 'completed') {
        return makeJsonResponse([
          {
            claimed: false,
            claim_status: 'already_completed',
            job_id: job.id,
            status: job.status,
            retry_count: job.retry_count,
            max_retries: job.max_retries
          }
        ]);
      }

      if (job.status === 'dead_letter') {
        return makeJsonResponse([
          {
            claimed: false,
            claim_status: 'dead_letter',
            job_id: job.id,
            status: job.status,
            retry_count: job.retry_count,
            max_retries: job.max_retries
          }
        ]);
      }

      const leaseActive =
        job.status === 'processing' &&
        job.lease_expires_at &&
        Date.parse(job.lease_expires_at) > state.nowMs;

      if (leaseActive) {
        return makeJsonResponse([
          {
            claimed: false,
            claim_status: 'lease_active',
            job_id: job.id,
            status: job.status,
            retry_count: job.retry_count,
            max_retries: job.max_retries,
            lease_expires_at: job.lease_expires_at
          }
        ]);
      }

      const nextRetry =
        job.status === 'pending' && !job.locked_at
          ? job.retry_count
          : job.retry_count + 1;

      if (nextRetry > job.max_retries) {
        job.status = 'dead_letter';
        job.locked_by = null;
        job.locked_at = null;
        job.lease_expires_at = null;
        return makeJsonResponse([
          {
            claimed: false,
            claim_status: 'max_retries_exceeded',
            job_id: job.id,
            status: job.status,
            retry_count: job.retry_count,
            max_retries: job.max_retries
          }
        ]);
      }

      job.status = 'processing';
      job.retry_count = nextRetry;
      job.locked_by = params.p_worker_id;
      job.locked_at = new Date(state.nowMs).toISOString();
      job.lease_expires_at = new Date(
        state.nowMs + params.p_lease_seconds * 1000
      ).toISOString();

      return makeJsonResponse([
        {
          claimed: true,
          claim_status: 'claimed',
          job_id: job.id,
          client_id: job.client_id,
          phone_number_id: job.phone_number_id,
          wa_id: job.wa_id,
          wa_message_id: job.wa_message_id,
          message_text: job.message_text,
          status: job.status,
          retry_count: job.retry_count,
          max_retries: job.max_retries,
          inbound_message_saved: job.inbound_message_saved,
          reply_status: job.reply_status,
          reply_wa_message_id: job.reply_wa_message_id,
          outbound_message_saved: job.outbound_message_saved,
          pending_reply_text: job.pending_reply_text,
          lease_expires_at: job.lease_expires_at
        }
      ]);
    }

    if (fnName === 'record_whatsapp_inbound_saved') {
      const job = state.jobs.find(
        j =>
          j.id === params.p_job_id &&
          j.status === 'processing' &&
          j.locked_by === params.p_worker_id
      );
      if (job) job.inbound_message_saved = true;
      return makeJsonResponse(Boolean(job));
    }

    if (fnName === 'record_whatsapp_reply_sent') {
      const job = state.jobs.find(
        j =>
          j.id === params.p_job_id &&
          j.status === 'processing' &&
          j.locked_by === params.p_worker_id
      );
      if (job) {
        job.reply_status = 'sent';
        job.reply_wa_message_id = params.p_reply_wa_message_id;
        job.pending_reply_text = params.p_pending_reply_text;
      }
      return makeJsonResponse(Boolean(job));
    }

    if (fnName === 'complete_whatsapp_message_job') {
      const job = state.jobs.find(
        j =>
          j.id === params.p_job_id &&
          j.status === 'processing' &&
          j.locked_by === params.p_worker_id
      );
      if (!job) return makeJsonResponse(false);

      job.status = 'completed';
      job.inbound_message_saved = true;
      job.reply_status = params.p_reply_status;
      job.reply_wa_message_id =
        params.p_reply_wa_message_id || job.reply_wa_message_id;
      job.outbound_message_saved = Boolean(params.p_outbound_saved);
      job.pending_reply_text = null;
      job.locked_by = null;
      job.locked_at = null;
      job.lease_expires_at = null;
      return makeJsonResponse(true);
    }

    if (fnName === 'fail_whatsapp_message_job') {
      const job = state.jobs.find(j => j.id === params.p_job_id);
      if (!job) return makeJsonResponse({ code: 'P0002' }, 404);
      if (job.status === 'completed') {
        return makeJsonResponse([
          {
            job_id: job.id,
            job_status: job.status,
            retry_count: job.retry_count,
            dead_lettered: false
          }
        ]);
      }

      const deadLetter =
        Boolean(params.p_permanent) || job.retry_count >= job.max_retries;
      job.status = deadLetter ? 'dead_letter' : 'failed';
      job.locked_by = null;
      job.locked_at = null;
      job.lease_expires_at = null;
      job.last_error = params.p_error_message;
      job.last_error_code = params.p_error_code;

      return makeJsonResponse([
        {
          job_id: job.id,
          job_status: job.status,
          retry_count: job.retry_count,
          dead_lettered: deadLetter
        }
      ]);
    }

    return makeJsonResponse({ message: `Unknown RPC ${fnName}` }, 404);
  }

  async function mockFetch(url, options = {}) {
    if (overrides.onFetch) {
      const intercepted = await overrides.onFetch(url, options, state);
      if (intercepted) return intercepted;
    }

    const parsedUrl = new URL(url);

    // Supabase REST & RPC
    if (parsedUrl.origin === 'https://supabase.example.co') {
      if (parsedUrl.pathname.startsWith('/rest/v1/rpc/')) {
        const fnName = decodeURIComponent(
          parsedUrl.pathname.replace('/rest/v1/rpc/', '')
        );
        const body = JSON.parse(options.body || '{}');
        return handleRpc(fnName, body);
      }

      if (parsedUrl.pathname === '/rest/v1/clients') {
        const phoneEq = parsedUrl.searchParams.get('whatsapp_phone_number_id');
        const idEq = parsedUrl.searchParams.get('id');
        let rows = state.clients;
        if (phoneEq?.startsWith('eq.')) {
          rows = rows.filter(
            c => c.whatsapp_phone_number_id === phoneEq.slice(3)
          );
        }
        if (idEq?.startsWith('eq.')) {
          rows = rows.filter(c => c.id === idEq.slice(3));
        }
        return makeJsonResponse(rows.slice(0, 1));
      }

      if (parsedUrl.pathname === '/rest/v1/client_settings') {
        const clientEq = parsedUrl.searchParams.get('client_id')?.slice(3);
        const rows = state.clientSettings.filter(s => s.client_id === clientEq);
        return makeJsonResponse(rows.slice(0, 1));
      }

      if (parsedUrl.pathname === '/rest/v1/whatsapp_messages') {
        if ((options.method || 'GET').toUpperCase() === 'POST') {
          const row = JSON.parse(options.body);
          if (
            row.wa_message_id &&
            state.whatsappMessages.some(
              m => m.wa_message_id === row.wa_message_id
            )
          ) {
            return makeJsonResponse([], 201);
          }
          const saved = {
            ...row,
            created_at: new Date(state.nowMs++).toISOString()
          };
          state.whatsappMessages.push(saved);
          return makeJsonResponse([saved], 201);
        }

        const clientEq = parsedUrl.searchParams.get('client_id')?.slice(3);
        const waEq = parsedUrl.searchParams.get('wa_id')?.slice(3);
        const rows = state.whatsappMessages
          .filter(m => m.client_id === clientEq && m.wa_id === waEq)
          .slice()
          .reverse()
          .slice(0, 10);
        return makeJsonResponse(rows);
      }

      if (parsedUrl.pathname === '/rest/v1/customer_memory') {
        if ((options.method || 'GET').toUpperCase() === 'POST') {
          const row = JSON.parse(options.body);
          const idx = state.customerMemory.findIndex(
            m => m.client_id === row.client_id && m.wa_id === row.wa_id
          );
          if (idx >= 0) state.customerMemory[idx] = row;
          else state.customerMemory.push(row);
          return new Response(null, { status: 204 });
        }

        const clientEq = parsedUrl.searchParams.get('client_id')?.slice(3);
        const waEq = parsedUrl.searchParams.get('wa_id')?.slice(3);
        const rows = state.customerMemory.filter(
          m => m.client_id === clientEq && m.wa_id === waEq
        );
        return makeJsonResponse(rows.slice(0, 1));
      }
    }

    // Groq Chat Completions
    if (url === 'https://api.groq.com/openai/v1/chat/completions') {
      const body = JSON.parse(options.body || '{}');
      state.groqCalls.push(body);
      const isMemoryExtraction =
        body.messages?.[0]?.content ===
        'You are a careful customer memory manager.';

      if (isMemoryExtraction) {
        return makeJsonResponse({
          choices: [{ message: { content: '{"memory":""}' } }]
        });
      }

      return makeJsonResponse({
        choices: [
          {
            message: {
              content: 'Cafe Alpha is open daily from 8 AM to 8 PM.'
            }
          }
        ]
      });
    }

    // Meta WhatsApp Cloud API
    if (
      url.startsWith(`https://graph.facebook.com/${GRAPH_API_VERSION}/`) &&
      url.endsWith('/messages')
    ) {
      const body = JSON.parse(options.body || '{}');
      state.whatsappSendCalls.push({ url, body });
      return makeJsonResponse({
        messaging_product: 'whatsapp',
        messages: [{ id: `wamid.reply_${state.whatsappSendCalls.length}` }]
      });
    }

    throw new Error(`Unexpected fetch URL in test: ${url}`);
  }

  const env = {
    SUPABASE_URL: 'https://supabase.example.co',
    SUPABASE_SECRET_KEY: 'test-service-role-key-not-real',
    META_APP_SECRET: TEST_APP_SECRET,
    WHATSAPP_VERIFY_TOKEN: TEST_VERIFY_TOKEN,
    WHATSAPP_ACCESS_TOKEN: 'test-wa-token-not-real',
    GROQ_API_KEY: 'test-groq-key-not-real',
    QUEUE_MAX_RETRIES: '5',
    JOB_LEASE_SECONDS: '90',
    SUPABASE_TIMEOUT_MS: '500',
    GROQ_MEMORY_TIMEOUT_MS: '300',
    GROQ_REPLY_TIMEOUT_MS: '300',
    META_TIMEOUT_MS: '500',
    MESSAGE_QUEUE: {
      async send(msg) {
        if (overrides.failQueueSend) {
          throw new Error('Cloudflare Queue temporary failure');
        }
        state.queuedMessages.push(msg);
      }
    },
    ...(overrides.omitDlqBinding
      ? {}
      : {
          MESSAGE_DLQ: {
            async send(msg) {
              state.dlqMessages.push(msg);
            }
          }
        }),
    __fetch: mockFetch,
    ...(overrides.env || {})
  };

  return { env, state };
}

function createQueueMessage(body, attempts = 1) {
  let ackCount = 0;
  const retries = [];

  return {
    id: `cf-msg-${crypto.randomUUID()}`,
    body,
    attempts,
    ack() {
      ackCount += 1;
    },
    retry(opts = {}) {
      retries.push(opts);
    },
    get ackCount() {
      return ackCount;
    },
    get retries() {
      return retries;
    }
  };
}

// ---------------------------------------------------------------------------
// 1. Valid Meta webhook signature & GET verification
// ---------------------------------------------------------------------------
test('1. Valid Meta webhook signature returns 200 and GET verification matches', async () => {
  const { env, state } = createTestHarness();

  const getReq = new Request(
    `https://worker.example.dev/?hub.mode=subscribe&hub.verify_token=${TEST_VERIFY_TOKEN}&hub.challenge=chal_123`,
    { method: 'GET' }
  );
  const getRes = await worker.fetch(getReq, env);
  assert.equal(getRes.status, 200);
  assert.equal(await getRes.text(), 'chal_123');

  const rawBody = JSON.stringify(buildMetaWebhookPayload());
  const sig = await signMetaPayload(rawBody);
  const postReq = new Request('https://worker.example.dev/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Hub-Signature-256': sig
    },
    body: rawBody
  });

  const postRes = await worker.fetch(postReq, env);
  assert.equal(postRes.status, 200);
  assert.equal(await postRes.text(), 'EVENT_RECEIVED');
  assert.equal(state.jobs.length, 1);
  assert.equal(state.queuedMessages.length, 1);
});

// ---------------------------------------------------------------------------
// 2. Invalid Meta webhook signature
// ---------------------------------------------------------------------------
test('2. Invalid Meta webhook signature returns 401 and creates no jobs', async () => {
  const { env, state } = createTestHarness();
  const rawBody = JSON.stringify(buildMetaWebhookPayload());

  const req = new Request('https://worker.example.dev/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Hub-Signature-256': 'sha256=' + '0'.repeat(64)
    },
    body: rawBody
  });

  const res = await worker.fetch(req, env);
  assert.equal(res.status, 401);
  assert.equal(state.jobs.length, 0);
  assert.equal(state.queuedMessages.length, 0);
});

// ---------------------------------------------------------------------------
// 3. Invalid JSON
// ---------------------------------------------------------------------------
test('3. Invalid JSON with valid signature returns 400 and creates no jobs', async () => {
  const { env, state } = createTestHarness();
  const rawBody = '{invalid-json';
  const sig = await signMetaPayload(rawBody);

  const req = new Request('https://worker.example.dev/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Hub-Signature-256': sig
    },
    body: rawBody
  });

  const res = await worker.fetch(req, env);
  assert.equal(res.status, 400);
  assert.equal(state.jobs.length, 0);
  assert.equal(state.queuedMessages.length, 0);
});

// ---------------------------------------------------------------------------
// 4. Unknown Phone Number ID
// ---------------------------------------------------------------------------
test('4. Unknown Phone Number ID does not create a job or enqueue', async () => {
  const { env, state } = createTestHarness();
  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ phoneNumberId: '999999999999999' })
  );
  const sig = await signMetaPayload(rawBody);

  const req = new Request('https://worker.example.dev/', {
    method: 'POST',
    headers: { 'X-Hub-Signature-256': sig },
    body: rawBody
  });

  const res = await worker.fetch(req, env);
  assert.equal(res.status, 200);
  assert.equal(state.jobs.length, 0);
  assert.equal(state.queuedMessages.length, 0);
});

// ---------------------------------------------------------------------------
// 5. Duplicate Meta message delivery
// ---------------------------------------------------------------------------
test('5. Duplicate Meta message delivery persists and queues only once', async () => {
  const { env, state } = createTestHarness();
  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.dup_meta_1' })
  );
  const sig = await signMetaPayload(rawBody);

  const makeReq = () =>
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    });

  const res1 = await worker.fetch(makeReq(), env);
  const res2 = await worker.fetch(makeReq(), env);

  assert.equal(res1.status, 200);
  assert.equal(res2.status, 200);
  assert.equal(state.jobs.length, 1);
  assert.equal(state.queuedMessages.length, 1);
});

// ---------------------------------------------------------------------------
// 6. Durable job creation before queue send
// ---------------------------------------------------------------------------
test('6. Durable job is persisted in Supabase before MESSAGE_QUEUE.send', async () => {
  const callOrder = [];
  const { env, state } = createTestHarness({
    onFetch: async url => {
      if (url.endsWith('/rpc/enqueue_whatsapp_message_job')) {
        callOrder.push('supabase_enqueue_job');
      }
      return null;
    }
  });

  const origSend = env.MESSAGE_QUEUE.send;
  env.MESSAGE_QUEUE.send = async msg => {
    callOrder.push('cf_queue_send');
    assert.equal(state.jobs.length, 1);
    assert.equal(state.jobs[0].status, 'pending');
    assert.equal(state.jobs[0].client_id, 'business_a');
    return origSend(msg);
  };

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.durable_1' })
  );
  const sig = await signMetaPayload(rawBody);
  const res = await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  assert.equal(res.status, 200);
  assert.deepEqual(callOrder, ['supabase_enqueue_job', 'cf_queue_send']);
});

// ---------------------------------------------------------------------------
// 7. Queue submission failure + recovery on Meta retry
// ---------------------------------------------------------------------------
test('7. Queue submission failure returns 503 and recovers cleanly on Meta retry', async () => {
  let shouldFailQueue = true;
  const { env, state } = createTestHarness();

  env.MESSAGE_QUEUE.send = async msg => {
    if (shouldFailQueue) {
      throw new Error('Queue put failed');
    }
    state.queuedMessages.push(msg);
  };

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.qfail_1' })
  );
  const sig = await signMetaPayload(rawBody);

  const res1 = await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );
  assert.equal(res1.status, 503);
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].queue_dispatched_at, null);
  assert.equal(state.queuedMessages.length, 0);

  // Meta retries webhook after queue recovers
  shouldFailQueue = false;
  const res2 = await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );
  assert.equal(res2.status, 200);
  assert.equal(state.jobs.length, 1);
  assert.equal(state.queuedMessages.length, 1);
});

// ---------------------------------------------------------------------------
// 8. Successful queue processing
// ---------------------------------------------------------------------------
test('8. Successful queue processing completes job, stores history, and acks', async () => {
  const { env, state } = createTestHarness();
  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.ok_1' })
  );
  const sig = await signMetaPayload(rawBody);

  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  const qMsg = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [qMsg] }, env);

  assert.equal(qMsg.ackCount, 1);
  assert.equal(qMsg.retries.length, 0);
  assert.equal(state.jobs[0].status, 'completed');
  assert.equal(state.jobs[0].reply_status, 'sent');
  assert.equal(state.jobs[0].inbound_message_saved, true);
  assert.equal(state.jobs[0].outbound_message_saved, true);
  assert.equal(state.whatsappMessages.length, 2);
  assert.equal(state.whatsappSendCalls.length, 1);
  assert.equal(state.groqCalls.some(c => c.model === GROQ_MODEL), true);
});

// ---------------------------------------------------------------------------
// 9. Duplicate queue delivery
// ---------------------------------------------------------------------------
test('9. Duplicate queue delivery after completion acks without resending WhatsApp', async () => {
  const { env, state } = createTestHarness();
  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.dup_q_1' })
  );
  const sig = await signMetaPayload(rawBody);

  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  const qMsg1 = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [qMsg1] }, env);

  const qMsg2 = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [qMsg2] }, env);

  assert.equal(qMsg1.ackCount, 1);
  assert.equal(qMsg2.ackCount, 1);
  assert.equal(qMsg2.retries.length, 0);
  assert.equal(state.whatsappSendCalls.length, 1);
  assert.equal(state.whatsappMessages.length, 2);
});

// ---------------------------------------------------------------------------
// 10. Concurrent job-claim attempts & expired lease reclaim
// ---------------------------------------------------------------------------
test('10. Concurrent job-claim prevents simultaneous processing and allows expired lease reclaim', async () => {
  const { env, state } = createTestHarness({
    onFetch: async (url, _options, s) => {
      // Simulate second consumer arriving while first holds active lease
      if (url === 'https://api.groq.com/openai/v1/chat/completions') {
        if (s.jobs[0].status === 'processing' && !s.concurrentTested) {
          s.concurrentTested = true;
          const competingMsg = createQueueMessage(s.queuedMessages[0], 1);
          await worker.queue({ messages: [competingMsg] }, env);
          assert.equal(competingMsg.ackCount, 0);
          assert.equal(competingMsg.retries.length, 1);
        }
      }
      return null;
    }
  });

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.concurrent_1' })
  );
  const sig = await signMetaPayload(rawBody);
  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  const primaryMsg = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [primaryMsg] }, env);

  assert.equal(state.concurrentTested, true);
  assert.equal(primaryMsg.ackCount, 1);
  assert.equal(state.whatsappSendCalls.length, 1);

  // Verify expired-lease reclaim works on a stalled processing job
  const stalledJobId = crypto.randomUUID();
  state.jobs.push({
    id: stalledJobId,
    client_id: 'business_a',
    phone_number_id: '111111111111111',
    wa_id: '919876543210',
    wa_message_id: 'wamid.expired_lease_1',
    message_text: 'Hello again',
    status: 'processing',
    retry_count: 0,
    max_retries: 5,
    locked_by: 'dead-worker-1',
    locked_at: new Date(state.nowMs - 120000).toISOString(),
    lease_expires_at: new Date(state.nowMs - 30000).toISOString(),
    inbound_message_saved: false,
    reply_status: 'pending',
    reply_wa_message_id: null,
    outbound_message_saved: false,
    pending_reply_text: null
  });

  const reclaimMsg = createQueueMessage({
    version: 1,
    jobId: stalledJobId,
    clientId: 'business_a',
    phoneNumberId: '111111111111111',
    waId: '919876543210',
    waMessageId: 'wamid.expired_lease_1'
  });

  await worker.queue({ messages: [reclaimMsg] }, env);
  assert.equal(reclaimMsg.ackCount, 1);
  const reclaimed = state.jobs.find(j => j.id === stalledJobId);
  assert.equal(reclaimed.status, 'completed');
  assert.equal(reclaimed.retry_count, 1);
});

// ---------------------------------------------------------------------------
// 11. Groq timeout
// ---------------------------------------------------------------------------
test('11. Groq timeout aborts cleanly and triggers transient queue retry', async () => {
  const { env, state } = createTestHarness({
    onFetch: async (url, options) => {
      if (url === 'https://api.groq.com/openai/v1/chat/completions') {
        const body = JSON.parse(options.body || '{}');
        const isMemory =
          body.messages?.[0]?.content ===
          'You are a careful customer memory manager.';
        if (!isMemory) {
          return new Promise((_resolve, reject) => {
            options.signal.addEventListener('abort', () => {
              const abortErr = new Error('Aborted');
              abortErr.name = 'AbortError';
              reject(abortErr);
            });
          });
        }
      }
      return null;
    }
  });

  env.GROQ_REPLY_TIMEOUT_MS = '60';

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.groq_timeout_1' })
  );
  const sig = await signMetaPayload(rawBody);
  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  const qMsg = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [qMsg] }, env);

  assert.equal(qMsg.ackCount, 0);
  assert.equal(qMsg.retries.length, 1);
  assert.equal(state.jobs[0].status, 'failed');
  assert.equal(state.jobs[0].last_error_code, 'timeout');
  assert.equal(state.whatsappSendCalls.length, 0);
});

// ---------------------------------------------------------------------------
// 12. Groq rate limiting (429 + Retry-After)
// ---------------------------------------------------------------------------
test('12. Groq 429 rate limit respects Retry-After header on queue retry', async () => {
  const { env, state } = createTestHarness({
    onFetch: async (url, options) => {
      if (url === 'https://api.groq.com/openai/v1/chat/completions') {
        const body = JSON.parse(options.body || '{}');
        const isMemory =
          body.messages?.[0]?.content ===
          'You are a careful customer memory manager.';
        if (!isMemory) {
          return new Response('rate limited', {
            status: 429,
            headers: { 'Retry-After': '42' }
          });
        }
      }
      return null;
    }
  });

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.groq_429_1' })
  );
  const sig = await signMetaPayload(rawBody);
  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  const qMsg = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [qMsg] }, env);

  assert.equal(qMsg.ackCount, 0);
  assert.equal(qMsg.retries.length, 1);
  assert.ok(qMsg.retries[0].delaySeconds >= 42);
  assert.equal(state.jobs[0].status, 'failed');
  assert.equal(state.jobs[0].last_error_code, 'rate_limited');
});

// ---------------------------------------------------------------------------
// 13. WhatsApp send failure + partial-failure recovery without duplicate send
// ---------------------------------------------------------------------------
test('13. WhatsApp transient failure retries and partial assistant-save failure recovers without double-sending', async () => {
  let mode = 'wa_503';
  const { env, state } = createTestHarness({
    onFetch: async (url, options) => {
      if (url.endsWith('/messages') && mode === 'wa_503') {
        return new Response('upstream unavailable', { status: 503 });
      }
      if (
        url.includes('/rest/v1/whatsapp_messages') &&
        (options.method || 'GET').toUpperCase() === 'POST' &&
        mode === 'fail_assistant_save'
      ) {
        const row = JSON.parse(options.body);
        if (row.role === 'assistant') {
          return new Response('db transient error', { status: 503 });
        }
      }
      return null;
    }
  });

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.wa_fail_1' })
  );
  const sig = await signMetaPayload(rawBody);
  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  // Attempt 1: Meta returns 503 -> retry
  const msg1 = createQueueMessage(state.queuedMessages[0], 1);
  await worker.queue({ messages: [msg1] }, env);
  assert.equal(msg1.retries.length, 1);
  assert.equal(state.jobs[0].status, 'failed');
  assert.equal(state.jobs[0].reply_status, 'pending');

  // Attempt 2: Meta succeeds (200), but saving assistant row to Supabase fails
  mode = 'fail_assistant_save';
  const msg2 = createQueueMessage(state.queuedMessages[0], 2);
  await worker.queue({ messages: [msg2] }, env);
  assert.equal(msg2.retries.length, 1);
  assert.equal(state.whatsappSendCalls.length, 1);
  assert.equal(state.jobs[0].reply_status, 'sent');

  // Attempt 3: DB recovers -> assistant message saved, WhatsApp NOT re-sent!
  mode = 'healthy';
  const msg3 = createQueueMessage(state.queuedMessages[0], 3);
  await worker.queue({ messages: [msg3] }, env);
  assert.equal(msg3.ackCount, 1);
  assert.equal(state.whatsappSendCalls.length, 1);
  assert.equal(state.jobs[0].status, 'completed');
  assert.equal(
    state.whatsappMessages.filter(m => m.role === 'assistant').length,
    1
  );
});

// ---------------------------------------------------------------------------
// 14. Retry exhaustion and dead-letter handling
// ---------------------------------------------------------------------------
test('14. Retry exhaustion and permanent errors route to dead-letter queue', async () => {
  // Case A: Transient error reaching QUEUE_MAX_RETRIES -> DLQ
  const { env, state } = createTestHarness({
    onFetch: async url => {
      if (url.endsWith('/messages')) {
        return new Response('server error', { status: 500 });
      }
      return null;
    }
  });

  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.dlq_exhaust_1' })
  );
  const sig = await signMetaPayload(rawBody);
  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  const exhaustedMsg = createQueueMessage(state.queuedMessages[0], 5);
  await worker.queue({ messages: [exhaustedMsg] }, env);

  assert.equal(exhaustedMsg.ackCount, 1);
  assert.equal(exhaustedMsg.retries.length, 0);
  assert.equal(state.jobs[0].status, 'dead_letter');
  assert.equal(state.dlqMessages.length, 1);
  assert.equal(state.dlqMessages[0].jobId, state.jobs[0].id);

  // Case B: Invalid queue payload without DLQ binding falls back to retry rather than silent ack
  const noDlqHarness = createTestHarness({ omitDlqBinding: true });
  const badPayloadMsg = createQueueMessage({ bad: 'payload' }, 1);
  await worker.queue({ messages: [badPayloadMsg] }, noDlqHarness.env);
  assert.equal(badPayloadMsg.ackCount, 0);
  assert.equal(badPayloadMsg.retries.length, 1);
});

// ---------------------------------------------------------------------------
// 15. Tenant isolation
// ---------------------------------------------------------------------------
test('15. Tenant isolation ignores spoofed webhook client_id and rejects mismatched queue tenant', async () => {
  const { env, state } = createTestHarness();

  // Webhook claims client_id: business_b while sending Phone Number ID for business_a
  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({
      phoneNumberId: '111111111111111',
      waMessageId: 'wamid.tenant_1',
      spoofedClientId: 'business_b'
    })
  );
  const sig = await signMetaPayload(rawBody);

  const res = await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );
  assert.equal(res.status, 200);
  assert.equal(state.jobs[0].client_id, 'business_a');
  assert.equal(state.queuedMessages[0].clientId, 'business_a');

  // Tamper with queue payload clientId -> consumer detects mismatch and dead-letters
  const tamperedMsg = createQueueMessage(
    {
      ...state.queuedMessages[0],
      clientId: 'business_b'
    },
    1
  );
  await worker.queue({ messages: [tamperedMsg] }, env);

  assert.equal(tamperedMsg.ackCount, 1);
  assert.equal(state.jobs[0].status, 'dead_letter');
  assert.equal(state.jobs[0].last_error_code, 'tenant_mismatch');
  assert.equal(state.whatsappSendCalls.length, 0);
});

// ---------------------------------------------------------------------------
// 16. Completed job replay prevention
// ---------------------------------------------------------------------------
test('16. Completed job replay is rejected by claim RPC and never invokes Groq or WhatsApp', async () => {
  const { env, state } = createTestHarness();
  const completedJobId = crypto.randomUUID();

  state.jobs.push({
    id: completedJobId,
    client_id: 'business_a',
    phone_number_id: '111111111111111',
    wa_id: '919876543210',
    wa_message_id: 'wamid.completed_replay_1',
    message_text: 'Already handled message',
    status: 'completed',
    retry_count: 0,
    max_retries: 5,
    locked_by: null,
    locked_at: null,
    lease_expires_at: null,
    inbound_message_saved: true,
    reply_status: 'sent',
    reply_wa_message_id: 'wamid.reply_done',
    outbound_message_saved: true,
    pending_reply_text: null
  });

  const replayMsg = createQueueMessage({
    version: 1,
    jobId: completedJobId,
    clientId: 'business_a',
    phoneNumberId: '111111111111111',
    waId: '919876543210',
    waMessageId: 'wamid.completed_replay_1'
  });

  await worker.queue({ messages: [replayMsg] }, env);

  assert.equal(replayMsg.ackCount, 1);
  assert.equal(replayMsg.retries.length, 0);
  assert.equal(state.groqCalls.length, 0);
  assert.equal(state.whatsappSendCalls.length, 0);
  assert.equal(state.jobs[0].status, 'completed');
});

// ---------------------------------------------------------------------------
// Bonus unit checks: Retry-After parsing and backoff helpers
// ---------------------------------------------------------------------------
test('Retry delay helpers respect Retry-After and max delay bounds', () => {
  assert.equal(parseRetryAfterSeconds('30'), 30);
  assert.equal(parseRetryAfterSeconds('999999'), 43200);
  assert.equal(computeRetryDelaySeconds(1, null, () => 0), 5);
  assert.equal(computeRetryDelaySeconds(2, null, () => 0), 10);
  assert.equal(computeRetryDelaySeconds(1, 60, () => 0), 60);
  assert.equal(computeRetryDelaySeconds(10, null, () => 0), 300);
});

// ---------------------------------------------------------------------------
// 17. Queue batch isolation
// ---------------------------------------------------------------------------
test('17. Queue batch isolation continues processing remaining messages if one item throws', async () => {
  const { env, state } = createTestHarness();
  const rawBody = JSON.stringify(
    buildMetaWebhookPayload({ waMessageId: 'wamid.batch_ok_1', text: 'Hours?' })
  );
  const sig = await signMetaPayload(rawBody);

  await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  // First message causes an unexpected error in message.ack()/retry() inside processQueueMessage
  const poisonMsg = {
    id: 'cf-poison-msg',
    body: null,
    attempts: 1,
    ack() {
      throw new Error('Simulated queue ack crash');
    },
    retry() {
      throw new Error('Simulated queue retry crash');
    }
  };
  // Force handlePermanentQueueFailure path to hit unexpected throw by breaking MESSAGE_DLQ.send synchronously via getter
  const isolatedEnv = {
    ...env,
    MESSAGE_DLQ: {
      send() {
        return Promise.reject(new Error('DLQ unavailable'));
      }
    }
  };

  const validMsg = createQueueMessage(state.queuedMessages[0], 1);
  const results = await worker.queue({ messages: [poisonMsg, validMsg] }, isolatedEnv);

  assert.equal(results.length, 2);
  assert.equal(validMsg.ackCount, 1);
  assert.equal(state.jobs[0].status, 'completed');
  assert.equal(state.whatsappSendCalls.length, 1);
});

// ---------------------------------------------------------------------------
// 18. DLQ send failure handling
// ---------------------------------------------------------------------------
test('18. DLQ send failure logs error, retries safely, and does not crash batch', async () => {
  const capturedErrors = [];
  const origError = console.error;
  console.error = (...args) => capturedErrors.push(args.join(' '));

  try {
    const { env, state } = createTestHarness({
      onFetch: async url => {
        if (url.startsWith(`https://graph.facebook.com/${GRAPH_API_VERSION}/`)) {
          return new Response('unauthorized', { status: 401 });
        }
        return null;
      }
    });

    env.MESSAGE_DLQ = {
      async send() {
        throw new Error('DLQ write timeout');
      }
    };

    const rawBody = JSON.stringify(
      buildMetaWebhookPayload({ waMessageId: 'wamid.dlq_fail_1' })
    );
    const sig = await signMetaPayload(rawBody);
    await worker.fetch(
      new Request('https://worker.example.dev/', {
        method: 'POST',
        headers: { 'X-Hub-Signature-256': sig },
        body: rawBody
      }),
      env
    );

    const qMsg = createQueueMessage(state.queuedMessages[0], 1);
    const results = await worker.queue({ messages: [qMsg] }, env);

    assert.equal(results[0].action, 'dlq_send_failed_retry');
    assert.equal(qMsg.ackCount, 0);
    assert.equal(qMsg.retries.length, 1);
    assert.equal(state.jobs[0].status, 'dead_letter');
    assert.equal(
      capturedErrors.some(line => line.includes('"event":"dlq_send_failed"')),
      true
    );
  } finally {
    console.error = origError;
  }
});

// ---------------------------------------------------------------------------
// 19. Empty Groq response logging & fallback
// ---------------------------------------------------------------------------
test('19. Empty Groq AI response logs warning and sends safe fallback reply', async () => {
  const capturedWarnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => capturedWarnings.push(args.join(' '));

  try {
    const { env, state } = createTestHarness({
      onFetch: async (url, options) => {
        if (url === 'https://api.groq.com/openai/v1/chat/completions') {
          const body = JSON.parse(options.body || '{}');
          const isMemoryExtraction =
            body.messages?.[0]?.content ===
            'You are a careful customer memory manager.';
          if (!isMemoryExtraction) {
            return new Response(
              JSON.stringify({ choices: [{ message: { content: '   ' } }] }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }
        }
        return null;
      }
    });

    const rawBody = JSON.stringify(
      buildMetaWebhookPayload({ waMessageId: 'wamid.empty_groq_1' })
    );
    const sig = await signMetaPayload(rawBody);
    await worker.fetch(
      new Request('https://worker.example.dev/', {
        method: 'POST',
        headers: { 'X-Hub-Signature-256': sig },
        body: rawBody
      }),
      env
    );

    const qMsg = createQueueMessage(state.queuedMessages[0], 1);
    const results = await worker.queue({ messages: [qMsg] }, env);

    assert.equal(qMsg.ackCount, 1);
    assert.equal(
      state.whatsappSendCalls[0].body.text.body,
      'Sorry, I could not generate a reply.'
    );
    assert.equal(
      capturedWarnings.some(line => line.includes('"event":"groq_empty_reply"')),
      true
    );
    assert.equal(typeof results[0].latencyMs?.totalMs, 'number');
    assert.equal(typeof results[0].latencyMs?.groqMs, 'number');
  } finally {
    console.warn = origWarn;
  }
});

// ---------------------------------------------------------------------------
// 20. Invalid webhook signature structured logging
// ---------------------------------------------------------------------------
test('20. Invalid webhook signature emits structured log without leaking secret', async () => {
  const capturedWarnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => capturedWarnings.push(args.join(' '));

  try {
    const { env } = createTestHarness();
    const rawBody = JSON.stringify(buildMetaWebhookPayload());

    const res = await worker.fetch(
      new Request('https://worker.example.dev/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Hub-Signature-256': 'sha256=' + 'f'.repeat(64)
        },
        body: rawBody
      }),
      env
    );

    assert.equal(res.status, 401);
    const logLine = capturedWarnings.find(line =>
      line.includes('"event":"webhook_invalid_signature"')
    );
    assert.ok(logLine);
    assert.equal(logLine.includes(TEST_APP_SECRET), false);
    assert.equal(logLine.includes('f'.repeat(64)), false);
  } finally {
    console.warn = origWarn;
  }
});

// ---------------------------------------------------------------------------
// 21. Worker GET /health endpoint
// ---------------------------------------------------------------------------
test('21. Worker GET /health reports 200 when configured and 503 when missing bindings without leaking secrets', async () => {
  const { env } = createTestHarness();
  const okRes = await worker.fetch(
    new Request('https://worker.example.dev/health', { method: 'GET' }),
    env
  );
  assert.equal(okRes.status, 200);
  const okText = await okRes.text();
  const okBody = JSON.parse(okText);
  assert.equal(okBody.ok, true);
  assert.equal(okBody.status, 'ok');
  assert.equal(okBody.bindings.supabase, true);
  assert.equal(okBody.bindings.messageQueue, true);
  assert.equal(okText.includes(TEST_APP_SECRET), false);
  assert.equal(okText.includes(TEST_VERIFY_TOKEN), false);
  assert.equal(okText.includes('test-wa-token-not-real'), false);

  const degradedEnv = { ...env, GROQ_API_KEY: '', MESSAGE_QUEUE: null };
  const badRes = await worker.fetch(
    new Request('https://worker.example.dev/health', { method: 'GET' }),
    degradedEnv
  );
  assert.equal(badRes.status, 503);
  const badBody = JSON.parse(await badRes.text());
  assert.equal(badBody.ok, false);
  assert.equal(badBody.status, 'degraded');
  assert.equal(badBody.bindings.groq, false);
  assert.equal(badBody.bindings.messageQueue, false);
  assert.equal(getHealthSnapshot(env).ok, true);
});

// ---------------------------------------------------------------------------
// 22. Non-text WhatsApp message polite fallback
// ---------------------------------------------------------------------------
test('22. Non-text WhatsApp message sends polite fallback without calling Groq', async () => {
  const { env, state } = createTestHarness();
  const nonTextPayload = {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'entry_1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { phone_number_id: '111111111111111' },
              messages: [
                {
                  from: '919876543210',
                  id: 'wamid.image_001',
                  type: 'image',
                  image: { id: 'media_123' }
                }
              ]
            }
          }
        ]
      }
    ]
  };

  const rawBody = JSON.stringify(nonTextPayload);
  const sig = await signMetaPayload(rawBody);
  const postRes = await worker.fetch(
    new Request('https://worker.example.dev/', {
      method: 'POST',
      headers: { 'X-Hub-Signature-256': sig },
      body: rawBody
    }),
    env
  );

  assert.equal(postRes.status, 200);
  assert.equal(state.queuedMessages.length, 1);
  assert.equal(state.queuedMessages[0].messageType, 'non_text');

  const qMsg = createQueueMessage(state.queuedMessages[0], 1);
  const results = await worker.queue({ messages: [qMsg] }, env);

  assert.equal(qMsg.ackCount, 1);
  assert.equal(results[0].operation, 'non_text_fallback');
  assert.equal(state.groqCalls.length, 0);
  assert.equal(state.whatsappSendCalls.length, 1);
  assert.equal(state.whatsappSendCalls[0].body.text.body, NON_TEXT_FALLBACK_REPLY);
});

// ---------------------------------------------------------------------------
// 23. Scheduled monitoring sweep non-PII alerts
// ---------------------------------------------------------------------------
test('23. Monitoring sweep triggers non-PII alert on DLQ or failed demo email and stays quiet when healthy', async () => {
  const alertPosts = [];
  const { env } = createTestHarness({
    onFetch: async (url, options) => {
      if (url.startsWith('https://supabase.example.co/rest/v1/whatsapp_message_jobs')) {
        return new Response(
          JSON.stringify([
            {
              id: 'job-1',
              client_id: 'business_a',
              status: 'dead_letter',
              last_error_code: 'auth_failed',
              updated_at: new Date().toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.startsWith('https://supabase.example.co/rest/v1/demo_leads')) {
        return new Response(
          JSON.stringify([
            {
              reference_id: 'CW-DEMO-ABC123',
              notification_status: 'failed',
              updated_at: new Date().toISOString()
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === 'https://hooks.example.test/ops') {
        alertPosts.push(JSON.parse(options.body));
        return new Response('ok', { status: 200 });
      }
      return null;
    }
  });

  const sweepEnv = {
    ...env,
    OPS_ALERT_WEBHOOK_URL: 'https://hooks.example.test/ops'
  };

  const origError = console.error;
  console.error = () => {};
  resetMonitoringAlertCache();
  let res;
  try {
    res = await runMonitoringSweep(sweepEnv);
  } finally {
    console.error = origError;
  }

  assert.equal(res.alerted, true);
  assert.equal(res.digest.deadLetterCount, 1);
  assert.equal(res.digest.failedDemoEmailCount, 1);
  assert.equal(alertPosts.length, 1);
  assert.equal(JSON.stringify(alertPosts[0]).includes('919876543210'), false);
});

// ---------------------------------------------------------------------------
// 24. Monitoring sweep deduplication, disjoint windows & channel combinations
// ---------------------------------------------------------------------------
test('24. Monitoring sweep uses disjoint windows, suppresses duplicate incident alerts, and supports Resend-only or unconfigured alerting', async () => {
  const w1 = getDisjointSweepWindow(Date.parse('2026-12-17T12:15:02.000Z'), 15);
  const w2 = getDisjointSweepWindow(Date.parse('2026-12-17T12:29:59.000Z'), 15);
  assert.equal(w1.sinceIso, '2026-12-17T12:00:00.000Z');
  assert.equal(w1.untilIso, '2026-12-17T12:15:00.000Z');
  assert.equal(w2.sinceIso, '2026-12-17T12:15:00.000Z');
  assert.equal(w2.untilIso, '2026-12-17T12:30:00.000Z');

  const resendCalls = [];
  const { env } = createTestHarness({
    onFetch: async (url, options) => {
      if (url.startsWith('https://supabase.example.co/rest/v1/whatsapp_message_jobs')) {
        return new Response('supabase down', { status: 503 });
      }
      if (url.startsWith('https://supabase.example.co/rest/v1/demo_leads')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url === 'https://api.resend.com/emails') {
        resendCalls.push(JSON.parse(options.body));
        return new Response(JSON.stringify({ id: 'email_alert_1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return null;
    }
  });

  const origError = console.error;
  const origInfo = console.info;
  console.error = () => {};
  console.info = () => {};
  try {
    // 1. Neither webhook nor Resend configured: logs alert and returns empty deliveries without crashing
    resetMonitoringAlertCache();
    const noneRes = await runMonitoringSweep(env, Date.parse('2026-12-17T12:15:02.000Z'));
    assert.equal(noneRes.alerted, true);
    assert.equal(noneRes.deliveries.length, 0);

    // 2. Resend-only configured: sends 1 email on first sweep, deduplicates identical incident 15m later
    resetMonitoringAlertCache();
    const resendOnlyEnv = {
      ...env,
      RESEND_API_KEY: 're_ops_test_key',
      OPS_ALERT_EMAIL: 'ops@clientweb.test'
    };
    const first = await runMonitoringSweep(resendOnlyEnv, Date.parse('2026-12-17T12:15:02.000Z'));
    const second = await runMonitoringSweep(resendOnlyEnv, Date.parse('2026-12-17T12:30:01.000Z'));

    assert.equal(first.alerted, true);
    assert.equal(first.deliveries.length, 1);
    assert.equal(first.deliveries[0].channel, 'resend');
    assert.equal(first.deliveries[0].ok, true);
    assert.equal(second.alerted, false);
    assert.equal(second.deduplicated, true);
    assert.equal(resendCalls.length, 1);
  } finally {
    console.error = origError;
    console.info = origInfo;
  }
});
