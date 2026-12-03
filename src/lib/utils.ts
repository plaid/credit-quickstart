// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const callMyServer = async function <T = any>(
  endpoint: string,
  isPost: boolean = false,
  postData: unknown = null,
  onError?: (errorMsg: string) => void
): Promise<T | null> {
  const optionsObj: RequestInit = isPost ? { method: "POST" } : {};
  if (isPost && postData !== null) {
    optionsObj.headers = { "Content-type": "application/json" };
    optionsObj.body = JSON.stringify(postData);
  }
  const response = await fetch(endpoint, optionsObj);
  if (!response.ok) {
    await handleServerError(response, onError);
    return null;
  }
  const data = await response.json();
  console.log(`Result from calling ${endpoint}: ${JSON.stringify(data)}`);
  return data as T;
};

const handleServerError = async function (
  responseObject: Response,
  onError?: (errorMsg: string) => void
): Promise<void> {
  const text = await responseObject.text().catch(() => "");
  let error: Record<string, unknown> | null = null;
  try {
    error = JSON.parse(text);
  } catch {
    // not JSON
  }
  console.error("Server error:", error ?? text);
  if (onError) {
    if (error) {
      const parts = ["❌ Server Error"];
      if (error.error_type) parts.push(String(error.error_type));
      if (error.error_code) parts.push(String(error.error_code));
      const message = String((error.error_message ?? error.error ?? text) || responseObject.status);
      onError(`${parts.join(" · ")}: ${message}`);
    } else {
      onError(`❌ Server Error ${responseObject.status}${text ? `: ${text}` : ""}`);
    }
  }
};

export const showAsCurrency = function (amount: number): string {
  return amount.toLocaleString("en-US", { style: "currency", currency: "USD" });
};

export const formatPhone = function (phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length === 11 && digits[0] === "1" ? digits.slice(1) : digits;
  if (local.length === 10) {
    return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
  }
  return phone;
};

const UPPERCASE_TERMS = new Set(["bnpl", "ewa"]);

export const formatCategory = function (raw: string): string {
  const words = raw
    .replace(/_/g, " ")
    .toLowerCase()
    .split(" ")
    .map((word) => (UPPERCASE_TERMS.has(word) ? word.toUpperCase() : word));
  if (words.length > 0 && !UPPERCASE_TERMS.has(words[0].toLowerCase())) {
    words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
  }
  return words.join(" ");
};

export const formatAttributeValue = function (value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value !== "object") return String(value);
  try {
    const obj = value as Record<string, unknown>;
    const rawAmount = obj.amount;
    if (typeof rawAmount === "number" || typeof rawAmount === "string") {
      const num = typeof rawAmount === "string" ? parseFloat(rawAmount) : rawAmount;
      if (!isNaN(num)) {
        const currency = typeof obj.iso_currency_code === "string" ? obj.iso_currency_code : "USD";
        return num.toLocaleString("en-US", { style: "currency", currency });
      }
    }
    return JSON.stringify(value);
  } catch {
    return "—";
  }
};

export const formatDate = function (dateStr: string): string {
  if (!dateStr) return "";
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

// Returns an error message, or null once the download has started.
export const downloadPdf = async (endpoint: string, filename: string): Promise<string | null> => {
  const response = await fetch(endpoint);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    return data.error_message ?? data.error ?? "Failed to download PDF.";
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return null;
};
