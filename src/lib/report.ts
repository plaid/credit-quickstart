import { CraReportProduct, CraReportResponse } from "./types";

type ProductName = CraReportProduct["product"];

export const findProduct = <N extends ProductName>(
  response: CraReportResponse | null,
  name: N
): Extract<CraReportProduct, { product: N }> | null =>
  (response?.report.products.find((p) => p.product === name) as Extract<CraReportProduct, { product: N }>) ?? null;

// A report can succeed for some products and fail for others; each failed
// product carries its own errors.
export const describeProductErrors = (response: CraReportResponse): string[] =>
  response.report.products.flatMap((p) =>
    (p.errors ?? []).map((e) => `${p.product}: ${e.error_code}${e.error_message ? ` — ${e.error_message}` : ""}`)
  );

export const describeWarnings = (response: CraReportResponse): string[] =>
  (response.warnings ?? []).map((w) => `Warning: ${w.warning_code}`);
