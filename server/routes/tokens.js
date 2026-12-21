import express from "express";
import plaidClient from "../plaid.js";
import { getRecord, updateRecord } from "../store.js";
import { DAYS_REQUESTED, REPORT_SETTINGS, newClientReportId, reportProducts } from "../cra.js";

const router = express.Router();

export const normalizeWebhookUrl = (url) => {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (!trimmed.includes("/server/receive_webhook")) {
    return trimmed.replace(/\/$/, "") + "/server/receive_webhook";
  }
  return trimmed;
};

router.post("/create_link_token", async (req, res, next) => {
  try {
    const record = getRecord();
    if (!record.plaidUserId) {
      res.status(400).json({ error: "No user found. Create a user first." });
      return;
    }

    const webhookUrl = process.env.WEBHOOK_URL || "";

    // Plaid Check generates this report when the user finishes Link, and sends
    // its report_id in the CRA_REPORT_READY webhook.
    const products = reportProducts(record);
    const linkTokenRequest = {
      user_id: record.plaidUserId,
      user: { client_user_id: record.clientUserId },
      client_name: "Platypus Lending",
      products: products.map(({ product }) => product),
      country_codes: ["US"],
      language: "en",
      consumer_report_permissible_purpose: REPORT_SETTINGS.consumer_report_permissible_purpose,
      // No GSE option is needed here: every cra_home_lending_voa report generated
      // with the DECISIONING decision stage includes a gse_reference_id to share
      // with a GSE. gse_options applies only to the legacy report this app
      // creates for PDFs (see reports.js).
      cra_report_parameter: {
        scope: REPORT_SETTINGS.scope,
        decision_stage: REPORT_SETTINGS.decision_stage,
        client_report_id: newClientReportId("loan-application"),
        days_requested: DAYS_REQUESTED,
        products,
      },
      enable_multi_item_link: true,
    };

    if (webhookUrl) {
      linkTokenRequest.webhook = webhookUrl;
    }

    const response = await plaidClient.link.createToken(linkTokenRequest);
    const linkToken = response.link_token;
    await updateRecord({ linkToken, reportId: null });
    console.log(`Link token created — products: [${linkTokenRequest.products.join(", ")}]`);
    res.json({ linkToken });
  } catch (error) {
    next(error);
  }
});

router.post("/update_webhook", async (req, res, next) => {
  try {
    const { newUrl } = req.body;
    if (!newUrl) {
      res.status(400).json({ error: "newUrl is required" });
      return;
    }
    const normalized = normalizeWebhookUrl(newUrl);
    process.env.WEBHOOK_URL = normalized;
    res.json({ status: "success", webhookUrl: normalized });
  } catch (error) {
    next(error);
  }
});

router.get("/webhook_url", async (req, res, next) => {
  try {
    res.json({ webhookUrl: process.env.WEBHOOK_URL || "" });
  } catch (error) {
    next(error);
  }
});

router.get("/validate_webhook", async (req, res, next) => {
  try {
    const webhookUrl = process.env.WEBHOOK_URL;
    if (!webhookUrl) {
      res.json({ valid: false, reason: "no webhook URL configured" });
      return;
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      // Any HTTP response (including 404/405) means the tunnel is up and reachable.
      // Only a network error (ECONNREFUSED, timeout) means it's not.
      await fetch(webhookUrl, { method: "GET", signal: controller.signal });
      clearTimeout(timeoutId);
      res.json({ valid: true });
    } catch (fetchErr) {
      clearTimeout(timeoutId);
      res.json({ valid: false, reason: fetchErr.message });
    }
  } catch (error) {
    next(error);
  }
});

export default router;
