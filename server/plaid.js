import { PlaidClient, PlaidEnvironment } from "plaid";

const PLAID_ENV = (process.env.PLAID_ENV || "sandbox").toLowerCase();

const PLAID_ENVIRONMENTS = {
  sandbox: PlaidEnvironment.Sandbox,
  production: PlaidEnvironment.Production,
};

// The client sends requests to Production when no environment is set, so
// fail fast on an unknown PLAID_ENV.
if (!Object.hasOwn(PLAID_ENVIRONMENTS, PLAID_ENV)) {
  throw new Error(`Unknown PLAID_ENV '${PLAID_ENV}'`);
}

// Logs every Plaid request and response.
const loggingFetch = async (url, init = {}) => {
  console.log(`Plaid API → ${init.method ?? "GET"} ${url}`);
  if (typeof init.body === "string") {
    try {
      console.log("  body:", JSON.stringify(JSON.parse(init.body), null, 2));
    } catch {
      console.log("  body:", init.body);
    }
  }

  let response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    console.error(`Plaid API ← (no response) ${url}: ${error.message}`);
    throw error;
  }

  if (response.ok) {
    console.log(`Plaid API ← ${response.status} ${url}`);
  } else {
    const d = await response
      .clone()
      .json()
      .catch(() => null);
    if (d?.error_code) {
      console.error(`Plaid API ← ${response.status} ${url}: ${d.error_type}/${d.error_code} — ${d.error_message} (request_id: ${d.request_id})`);
    } else {
      console.error(`Plaid API ← ${response.status} ${url}: ${response.statusText}`);
    }
  }
  return response;
};

const plaidClient = new PlaidClient({
  clientId: process.env.PLAID_CLIENT_ID,
  secret: process.env.PLAID_SECRET,
  version: "2020-09-14",
  environment: PLAID_ENVIRONMENTS[PLAID_ENV],
  fetch: loggingFetch,
});

export default plaidClient;
