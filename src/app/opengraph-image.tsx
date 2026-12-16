import { ImageResponse } from "next/og";

export const alt =
  "ClientWeb — AI-powered WhatsApp customer communication platform";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(160deg, #070e1b 0%, #0d1d3e 55%, #151d42 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <svg
            width="56"
            height="56"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              width="36"
              height="36"
              rx="9"
              fill="#0B1B3D"
              stroke="#3B82F6"
              strokeWidth="1.5"
            />
            <path
              d="M21.4 11.1A8.8 8.8 0 1 0 21.4 24.9"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M16.5 18C16.5 14.9 19 12.4 22.1 12.4C25.2 12.4 27.7 14.9 27.7 18C27.7 21.1 25.2 23.6 22.1 23.6"
              stroke="#60A5FA"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="22.1" cy="18" r="2.2" fill="#93C5FD" />
          </svg>
          <div style={{ display: "flex", fontSize: "34px", fontWeight: 700 }}>
            <span>Client</span>
            <span style={{ color: "#93C5FD" }}>Web</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: "940px",
            }}
          >
            Your business deserves a smarter way to talk to customers.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#CBD5E1",
              lineHeight: 1.4,
              maxWidth: "880px",
            }}
          >
            Unified customer communication and business automation—with live
            WhatsApp AI support, Knowledge Bases, and persistent customer memory.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#94A3B8",
          }}
        >
          <span>Customer Operations · WhatsApp Cloud API · Knowledge Base</span>
          <span style={{ color: "#93C5FD" }}>clientweb.inertiva.shop</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
