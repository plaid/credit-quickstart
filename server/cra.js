// Settings shared by every /link/token/create, /cra/report/create, and
// /cra/report/get call. /cra/report/get rejects a request whose scope,
// decision stage, or permissible purpose doesn't match the report it's reading.
export const REPORT_SETTINGS = {
  scope: "CLIENT_USER",
  decision_stage: "DECISIONING",
  consumer_report_permissible_purpose: "EXTENSION_OF_CREDIT",
};

export const DAYS_REQUESTED = 730;

export const DEFAULT_BETA_PRODUCTS = ["network_insights", "cashflow_insights", "lend_score"];

// LendScore stays on V1: V2 uses a different score scale and reason codes.
const BETA_PRODUCTS = {
  network_insights: { product: "cra_network_insights", version: "V2" },
  cashflow_insights: { product: "cra_cashflow_insights", version: "V2" },
  lend_score: { product: "cra_lend_score", version: "V1" },
};

export const HOME_LENDING_VOA = { product: "cra_home_lending_voa", version: "V1" };

export const reportProducts = (record) => {
  const enabledProducts = record.enabledProducts ?? DEFAULT_BETA_PRODUCTS;
  const products = [
    { product: "cra_base_report", version: "V1" },
    { product: "cra_income_insights", version: "V2" },
    ...enabledProducts.filter((id) => BETA_PRODUCTS[id]).map((id) => BETA_PRODUCTS[id]),
  ];
  if (record.homeLending) {
    products.push({ ...HOME_LENDING_VOA, options: { report_format: "VOA" } });
  }
  return products;
};

// /cra/report/get takes the products without their options; the options used
// to generate the report already apply.
export const withoutOptions = (products) =>
  products.map(({ product, version }) => ({ product, version }));

export const newClientReportId = (prefix) => `${prefix}-${Date.now()}`;
