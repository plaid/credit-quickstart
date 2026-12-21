import dotenv from "dotenv";
import express from "express";
import { exec } from "child_process";
import { getRecord, loadStore, updateRecord } from "./store.js";

dotenv.config();

const WEBHOOK_PORT = process.env.WEBHOOK_PORT || 8002;

await loadStore();

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.post("/server/receive_webhook", async (req, res, next) => {
  try {
    console.log("Webhook received:");
    console.dir(req.body, { colors: true, depth: null });

    const webhookType = req.body.webhook_type;
    const webhookCode = req.body.webhook_code;

    if (webhookType === "CRA_REPORT" && webhookCode === "CRA_REPORT_READY") {
      // Sent once per report, whether all, some, or none of its products
      // succeeded. Failed products return their errors from /cra/report/get.
      // error_code is set only when every product failed.
      const {
        report_id: reportId,
        user_id: userId,
        successful_products = [],
        failed_products = [],
        error_code: errorCode,
      } = req.body;
      console.log(
        `CRA report ${reportId} is ready. Succeeded: [${successful_products.map((p) => p.product).join(", ")}]` +
          ` Failed: [${failed_products.map((p) => p.product).join(", ")}]` +
          (errorCode ? ` Error: ${errorCode}` : "")
      );
      // The main server writes the store, so reload it before reading.
      await loadStore();
      const record = getRecord();
      if (userId !== record.plaidUserId) {
        console.log("Webhook is for a previous user; ignoring.");
        res.json({ status: "received" });
        return;
      }
      // /cra/report/create returns its report_id, so only the report generated
      // after Link needs its report_id from the webhook.
      if (!record.reportId && reportId) {
        await updateRecord({ reportId });
      }
      const mainServerPort = process.env.APP_PORT || 3001;
      await fetch(`http://localhost:${mainServerPort}/internal/report-ready`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error_code: errorCode ?? null }),
      });
    } else if (webhookType === "CHECK_REPORT" && webhookCode === "USER_CHECK_REPORT_READY") {
      // From the legacy report generated for PDF downloads. The main server
      // polls for it, so there's nothing to do here.
      console.log("Legacy report for PDF downloads is ready.");
    } else if (webhookType === "LINK" && webhookCode === "SESSION_FINISHED") {
      // Logged for visibility; this flow doesn't need the public tokens.
      console.log(`Link session finished: ${req.body.status}`);
    } else {
      console.log(`Unhandled webhook: ${webhookType}/${webhookCode}`);
    }

    res.json({ status: "received" });
  } catch (error) {
    next(error);
  }
});

const errorHandler = function (err, req, res, next) {
  console.error("Webhook server error:", err);
  res.status(500).json({ error: "Webhook processing failed" });
};
app.use(errorHandler);

const startServer = () => {
  app.listen(WEBHOOK_PORT, () => {
    console.log(`Webhook server listening on port ${WEBHOOK_PORT}`);
  }).on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Port ${WEBHOOK_PORT} in use — killing existing process and retrying...`);
      exec(`lsof -ti :${WEBHOOK_PORT} | xargs kill`, (killErr) => {
        if (killErr) {
          console.error(`❌ Failed to free port ${WEBHOOK_PORT}:`, killErr.message);
          process.exit(1);
        }
        setTimeout(startServer, 500);
      });
    } else {
      console.error("❌ Failed to start webhook server:", err);
      process.exit(1);
    }
  });
};

startServer();
