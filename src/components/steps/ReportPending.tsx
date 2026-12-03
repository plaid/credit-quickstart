import { useEffect, useRef, useState } from "react";
import { useAppContext } from "../../context/AppContext";
import { callMyServer } from "../../lib/utils";
import { FlowState } from "../../lib/constants";
import { describeProductErrors, describeWarnings, findProduct } from "../../lib/report";
import { CraReportResponse, HomeLendingData } from "../../lib/types";

const POLL_INTERVAL_MS = 5000;

interface ReportPendingProps {
  isRefresh?: boolean;
  isEmploymentRefresh?: boolean;
}

const ReportPending: React.FC<ReportPendingProps> = ({ isRefresh = false, isEmploymentRefresh = false }) => {
  const {
    setFlowState,
    setBaseReport,
    setIncomeInsights,
    setNetworkInsights,
    setCashflowInsights,
    setLendScore,
    homeLendingData,
    setHomeLendingData,
    isHomeLending,
    webhookUrl,
    setDebugInfo,
    resetApp,
    setPendingReportTab,
  } = useAppContext();
  const eventSourceRef = useRef<EventSource | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const webhookUrlRef = useRef(webhookUrl);
  const homeLendingDataRef = useRef(homeLendingData);
  useEffect(() => {
    webhookUrlRef.current = webhookUrl;
  }, [webhookUrl]);
  useEffect(() => {
    homeLendingDataRef.current = homeLendingData;
  }, [homeLendingData]);
  const [isResetting, setIsResetting] = useState(false);
  const [pollingFallback, setPollingFallback] = useState(false);

  const handleStartOver = async () => {
    setIsResetting(true);
    eventSourceRef.current?.close();
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    await resetApp();
  };

  const fetchReports = async () => {
    let coreError = "";
    const logCoreError = (msg: string) => { coreError = msg; };

    if (isEmploymentRefresh) {
      // Employment Refresh is its own report. The base report and all other
      // tabs reflect the original loan application and stay unchanged.
      const response = await callMyServer<CraReportResponse>(
        "/server/reports/employment_refresh",
        false,
        null,
        logCoreError
      );
      if (!response) {
        setDebugInfo(`Employment verification not ready yet — will retry.\n\n${coreError}`);
        return false;
      }
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setHomeLendingData({
        voa: homeLendingDataRef.current?.voa ?? null,
        employmentRefresh: findProduct(response, "cra_home_lending_voa") as HomeLendingData["employmentRefresh"],
      });
      const problems = describeProductErrors(response);
      setDebugInfo(problems.length ? `Employment verification finished with errors:\n${problems.join("\n")}` : "Employment verification complete.");
      setPendingReportTab("home_lending");
      setFlowState(FlowState.REPORT_READY);
      return true;
    }

    const response = await callMyServer<CraReportResponse>("/server/reports/report", false, null, logCoreError);
    if (!response) {
      setDebugInfo(`Report not ready yet — will retry.\n\n${coreError}`);
      return false;
    }
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    setBaseReport(findProduct(response, "cra_base_report"));
    setIncomeInsights(findProduct(response, "cra_income_insights"));
    setNetworkInsights(findProduct(response, "cra_network_insights"));
    setCashflowInsights(findProduct(response, "cra_cashflow_insights"));
    setLendScore(findProduct(response, "cra_lend_score"));
    if (isHomeLending) {
      setHomeLendingData({ voa: findProduct(response, "cra_home_lending_voa"), employmentRefresh: null });
    }
    const problems = [...describeWarnings(response), ...describeProductErrors(response)];
    setDebugInfo(problems.length ? `Report loaded.\n\nWarnings:\n${problems.join("\n")}` : "Report loaded successfully.");
    setFlowState(FlowState.REPORT_READY);
    return true;
  };

  const startPolling = (reason: string) => {
    if (pollIntervalRef.current) return;
    setPollingFallback(true);
    setDebugInfo(reason);
    pollIntervalRef.current = setInterval(() => {
      fetchReports().catch((err) => {
        console.error("Poll fetch failed:", err);
        setDebugInfo(`Error checking report — will retry.\n\n${err?.message ?? err}`);
      });
    }, POLL_INTERVAL_MS);
  };

  useEffect(() => {
    const es = new EventSource("/server/events/stream");
    eventSourceRef.current = es;

    const handleConnected = async () => {
      if (!webhookUrlRef.current) {
        startPolling("⚠️ No webhook URL configured — polling for report every 5s.");
        return;
      }

      const result = await callMyServer<{ valid: boolean }>(
        "/server/tokens/validate_webhook"
      );

      if (result?.valid) {
        setDebugInfo(`Waiting for webhook at ${webhookUrlRef.current}...`);
      } else {
        startPolling(
          `⚠️ Webhook receiver endpoint ${webhookUrlRef.current} invalid, falling back to polling every 5s.`
        );
      }
    };

    const handleReportReady = async () => {
      setDebugInfo("Report is ready! Fetching data...");
      const ready = await fetchReports();
      if (!ready) {
        startPolling("Report signaled ready but data isn't available yet — polling every 5s.");
      }
    };

    es.addEventListener("connected", handleConnected);
    es.addEventListener("report-ready", handleReportReady);

    es.onerror = () => {
      es.removeEventListener("connected", handleConnected);
      es.removeEventListener("report-ready", handleReportReady);
      if (!pollIntervalRef.current) {
        startPolling("⚠️ SSE connection failed — polling for report every 5s.");
      }
    };

    return () => {
      es.removeEventListener("connected", handleConnected);
      es.removeEventListener("report-ready", handleReportReady);
      es.close();
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  const handleManualCheck = async () => {
    setDebugInfo("Checking report status...");
    await fetchReports();
  };

  return (
    <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md text-center">
      <div className="flex justify-center mb-4">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-mint-200 border-t-mint-600"></div>
      </div>
      {isEmploymentRefresh ? (
        <>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            Verifying employment
          </h2>
          <p className="text-sm text-gray-500 mb-1">
            Checking deposit history to confirm continued employment.
          </p>
          <p className="text-sm text-gray-400 mb-6">
            This is the final verification step before closing — no new bank connection required.
          </p>
        </>
      ) : isRefresh ? (
        <>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            Generating updated report
          </h2>
          <p className="text-sm text-gray-500 mb-1">
            Simulating a returning borrower applying for a new loan.
          </p>
          <p className="text-sm text-gray-400 mb-6">
            Plaid is fetching their latest financial data — this usually takes just a moment.
          </p>
        </>
      ) : (
        <>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">
            You're all done!
          </h2>
          <p className="text-sm text-gray-500 mb-1">
            Your bank account is connected. Thanks for applying to Platypus Lending.
          </p>
          <p className="text-sm text-gray-400 mb-6">
            We're generating your application review for our team now — this usually takes just a moment.
          </p>
        </>
      )}

      {pollingFallback && (
        <div className="bg-yellow-50 border border-yellow-200 rounded p-3 mb-4 text-left">
          <p className="text-xs text-yellow-800">
            {webhookUrl
              ? `Webhook receiver endpoint ${webhookUrl} invalid, falling back to polling.`
              : "No webhook URL configured — polling for report status automatically."}
          </p>
        </div>
      )}

      <div className="flex gap-3 justify-center">
        <button
          onClick={handleManualCheck}
          className="bg-gray-100 text-gray-700 py-2 px-5 rounded hover:bg-gray-200 border border-gray-300 text-sm font-medium"
        >
          Check Now
        </button>
        <button
          onClick={handleStartOver}
          disabled={isResetting}
          className="text-sm text-gray-400 hover:text-gray-600 underline disabled:opacity-50"
        >
          Start Over
        </button>
      </div>
    </div>
  );
};

export default ReportPending;
