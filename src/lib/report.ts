import {
  BaseReportData,
  CraProductError,
  CashflowInsightsData,
  CraReportProduct,
  CraReportResponse,
  HomeLendingData,
  IncomeInsightsData,
  LendScoreData,
  NetworkInsightsData,
} from "./types";

type ProductName = CraReportProduct["product"];

export const findProduct = <N extends ProductName>(
  response: CraReportResponse | null,
  name: N
): Extract<CraReportProduct, { product: N }> | null =>
  (response?.report.products.find((p) => p.product === name) as Extract<CraReportProduct, { product: N }>) ?? null;

export const productErrors = (product: { errors?: (CraProductError | null)[] } | null): CraProductError[] =>
  (product?.errors ?? []).filter((error): error is CraProductError => error != null);

// A report can succeed for some products and fail for others; each failed
// product carries its own errors.
export const describeProductErrors = (response: CraReportResponse): string[] =>
  response.report.products.flatMap((p) =>
    productErrors(p).map((e) => `${p.product}: ${e.error_code}${e.error_message ? ` — ${e.error_message}` : ""}`)
  );

// /cra/report/get errors that waiting won't fix, unlike REPORT_NOT_READY.
const TERMINAL_REPORT_ERRORS = ["PRODUCT_GENERATION_FAILED", "REPORT_EXPIRED"];

export const isTerminalReportError = (message: string): boolean =>
  TERMINAL_REPORT_ERRORS.some((code) => message.includes(code));

export const describeWarnings = (response: CraReportResponse): string[] =>
  (response.warnings ?? []).map((w) => `Warning: ${w.warning_code}`);

export interface ReportSetters {
  setBaseReport: (data: BaseReportData | null) => void;
  setIncomeInsights: (data: IncomeInsightsData | null) => void;
  setNetworkInsights: (data: NetworkInsightsData | null) => void;
  setCashflowInsights: (data: CashflowInsightsData | null) => void;
  setLendScore: (data: LendScoreData | null) => void;
  setHomeLendingData: (data: HomeLendingData | null) => void;
}

export const employmentRefreshFrom = (response: CraReportResponse | null): HomeLendingData["employmentRefresh"] =>
  findProduct(response, "cra_home_lending_voa") as HomeLendingData["employmentRefresh"];

// Splits a /cra/report/get response into the per-tab state, and returns any
// warnings and per-product errors to show.
export const applyReport = (
  response: CraReportResponse,
  setters: ReportSetters,
  homeLending: { enabled: boolean; employmentRefresh: HomeLendingData["employmentRefresh"] }
): string[] => {
  setters.setBaseReport(findProduct(response, "cra_base_report"));
  setters.setIncomeInsights(findProduct(response, "cra_income_insights"));
  setters.setNetworkInsights(findProduct(response, "cra_network_insights"));
  setters.setCashflowInsights(findProduct(response, "cra_cashflow_insights"));
  setters.setLendScore(findProduct(response, "cra_lend_score"));
  if (homeLending.enabled) {
    setters.setHomeLendingData({
      voa: findProduct(response, "cra_home_lending_voa"),
      employmentRefresh: homeLending.employmentRefresh,
    });
  }
  return [...describeWarnings(response), ...describeProductErrors(response)];
};
