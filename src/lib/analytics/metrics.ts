export type AnalyticsMetricId =
  | "customers_total" | "customers_new" | "customers_returning"
  | "repeat_purchase_rate" | "retained_customers" | "churned_customers"
  | "customer_lifetime_value" | "orders_total" | "gross_revenue_minor"
  | "average_order_value_minor" | "refunds_minor" | "campaign_conversions"
  | "attributed_revenue_minor" | "automation_conversion_rate";

export interface AnalyticsMetricDefinition {
  id: AnalyticsMetricId;
  numerator: string;
  denominator?: string;
  currencyRequired: boolean;
  sourceTables: readonly string[];
  caveats: string;
}

export const ANALYTICS_METRICS: readonly AnalyticsMetricDefinition[] = [
  { id: "customers_total", numerator: "distinct non-merged customer_profiles.id", currencyRequired: false, sourceTables: ["customer_profiles"], caveats: "Snapshot at query time; scoped to one client." },
  { id: "customers_new", numerator: "profiles with first_seen_at in period", currencyRequired: false, sourceTables: ["customer_profiles"], caveats: "Use UTC period boundaries." },
  { id: "customers_returning", numerator: "customers with at least two completed orders", currencyRequired: false, sourceTables: ["commerce_orders"], caveats: "Define completed/valid financial statuses per provider." },
  { id: "repeat_purchase_rate", numerator: "customers with 2+ purchases", denominator: "customers with 1+ purchases", currencyRequired: false, sourceTables: ["commerce_orders"], caveats: "Cohort and observation window must be explicit." },
  { id: "retained_customers", numerator: "cohort customers with an in-window later purchase", currencyRequired: false, sourceTables: ["commerce_orders"], caveats: "Retention period and cohort period must be named." },
  { id: "churned_customers", numerator: "customers past a declared inactivity threshold", currencyRequired: false, sourceTables: ["customer_profiles", "commerce_orders"], caveats: "Churn is a configurable definition, not a universal event." },
  { id: "customer_lifetime_value", numerator: "net valid order value per customer", currencyRequired: true, sourceTables: ["commerce_orders", "commerce_refunds"], caveats: "Do not sum across currencies; conversion needs dated FX rates and policy." },
  { id: "orders_total", numerator: "distinct valid commerce_orders.id", currencyRequired: false, sourceTables: ["commerce_orders"], caveats: "Exclude cancelled/test orders by a documented policy." },
  { id: "gross_revenue_minor", numerator: "valid commerce_orders totals converted from fixed hundredths to the currency's ISO minor unit before refunds", currencyRequired: true, sourceTables: ["commerce_orders"], caveats: "Group by ISO currency and apply its exponent conversion; do not sum different currencies." },
  { id: "average_order_value_minor", numerator: "gross revenue converted to ISO currency minor units", denominator: "valid order count", currencyRequired: true, sourceTables: ["commerce_orders"], caveats: "One currency per result; apply the same fixed-hundredths conversion as gross revenue." },
  { id: "refunds_minor", numerator: "sum of refund ledger amount_minor", currencyRequired: true, sourceTables: ["commerce_refunds"], caveats: "Preserve refund currency and timestamps." },
  { id: "campaign_conversions", numerator: "distinct attributed order IDs", currencyRequired: false, sourceTables: ["marketing_attributions"], caveats: "Always report attribution model and window." },
  { id: "attributed_revenue_minor", numerator: "sum attributed_amount_minor, converted to fixed hundredths only when written to analytics_daily_rollups.attributed_revenue_cents", currencyRequired: true, sourceTables: ["marketing_attributions"], caveats: "Do not combine attribution models or currencies; conversion must follow the ISO exponent." },
  { id: "automation_conversion_rate", numerator: "eligible runs with attributed target event", denominator: "eligible completed runs", currencyRequired: false, sourceTables: ["automation_runs", "customer_events"], caveats: "Requires a declared conversion event and attribution window." },
];
