import { useAppContext } from "../context/AppContext";
import { FlowState } from "../lib/constants";
import { callMyServer } from "../lib/utils";
import Header from "../components/layout/Header";
import PlatypusLogo from "../components/PlatypusLogo";
import DebugPanel from "../components/layout/DebugPanel";
import ApplicantForm from "../components/steps/ApplicantForm";
import LinkConnect from "../components/steps/LinkConnect";
import ReportPending from "../components/steps/ReportPending";
import ReportDashboard from "../components/steps/ReportDashboard";
import { ApplicantFormData, CraReportResponse } from "../lib/types";
import { applyReport, employmentRefreshFrom, isTerminalReportError } from "../lib/report";
import { useState, useEffect } from "react";

const Home: React.FC = () => {
  const {
    flowState,
    setFlowState,
    setUserId,
    linkToken,
    setLinkToken,
    setApplicantData,
    setDebugInfo,
    setWebhookUrl,
    setBaseReport,
    setIncomeInsights,
    setNetworkInsights,
    setCashflowInsights,
    setLendScore,
    setHomeLendingData,
    setIsHomeLending,
    setIsGseSharing,
    setEnabledProducts,
  } = useAppContext();
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [linkExited, setLinkExited] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  useEffect(() => {
    const restoreState = async () => {
      const [webhookData, status] = await Promise.all([
        callMyServer<{ webhookUrl: string }>("/server/tokens/webhook_url"),
        callMyServer<{ hasUser: boolean; plaidUserId: string | null; homeLending: boolean; gseSharing: boolean; hasEmploymentRefresh: boolean; enabledProducts: string[] }>("/server/users/status"),
      ]);

      if (webhookData?.webhookUrl) setWebhookUrl(webhookData.webhookUrl);

      if (status?.hasUser) {
        if (status.plaidUserId) setUserId(status.plaidUserId);
        if (status.homeLending) setIsHomeLending(true);
        if (status.gseSharing) setIsGseSharing(true);
        if (status.enabledProducts) setEnabledProducts(status.enabledProducts);
        const loadEmploymentRefresh = status.homeLending && status.hasEmploymentRefresh;
        let reportError = "";
        let employmentRefreshError = "";
        const [response, employmentRefresh] = await Promise.all([
          callMyServer<CraReportResponse>("/server/reports/report", false, null, (msg) => {
            reportError = msg;
          }),
          loadEmploymentRefresh
            ? callMyServer<CraReportResponse>("/server/reports/employment_refresh", false, null, (msg) => {
                employmentRefreshError = msg;
              })
            : null,
        ]);
        if (response) {
          const problems = applyReport(
            response,
            { setBaseReport, setIncomeInsights, setNetworkInsights, setCashflowInsights, setLendScore, setHomeLendingData },
            { enabled: status.homeLending, employmentRefresh: employmentRefreshFrom(employmentRefresh) }
          );
          if (employmentRefreshError) problems.push(employmentRefreshError);
          if (problems.length > 0) {
            setDebugInfo(`Report restored.\n\nWarnings:\n${problems.join("\n")}`);
          }
          // An Employment Refresh that's still generating resumes waiting for it.
          setFlowState(
            employmentRefreshError.includes("REPORT_NOT_READY")
              ? FlowState.EMPLOYMENT_REFRESH_PENDING
              : FlowState.REPORT_READY
          );
        } else {
          if (isTerminalReportError(reportError)) {
            setDebugInfo(reportError);
            setRestoreError(reportError);
          }
          setFlowState(FlowState.REPORT_PENDING);
        }
      }
      setIsInitializing(false);
    };
    restoreState();
  }, [setWebhookUrl, setFlowState, setBaseReport, setIncomeInsights, setNetworkInsights, setCashflowInsights, setLendScore, setHomeLendingData, setIsHomeLending, setIsGseSharing, setEnabledProducts]);

  const handleApplyClicked = () => {
    setFlowState(FlowState.APPLICANT_FORM);
    setDebugInfo("Fill in your applicant info, or use 'Fill with test data' for sandbox credentials.");
  };

  const handleFormSubmit = async (data: ApplicantFormData) => {
    setIsCreatingUser(true);
    setApplicantData(data);
    setDebugInfo("Creating your Plaid user...");

    if (data.homeLending) setIsHomeLending(true);
    if (data.gseSharing) setIsGseSharing(true);
    if (data.enabledProducts) setEnabledProducts(data.enabledProducts);

    const result = await callMyServer<{ status: string; plaidUserId: string }>(
      "/server/users/create",
      true,
      data,
      setDebugInfo
    );

    if (!result) {
      setIsCreatingUser(false);
      return;
    }

    if (result.plaidUserId) setUserId(result.plaidUserId);
    setDebugInfo("User created. Generating Link token...");

    const tokenResult = await callMyServer<{ linkToken: string }>(
      "/server/tokens/create_link_token",
      true,
      {},
      setDebugInfo
    );

    if (!tokenResult) {
      setIsCreatingUser(false);
      return;
    }

    setLinkToken(tokenResult.linkToken);
    setDebugInfo(
      `Link token created. Opening Plaid Link...\n\nIn sandbox, use a non-OAuth institution (e.g. First Platypus Bank) with credentials that have income data:\n• Username: user_bank_income  Password: {}\n• Username: user_credit_profile_excellent  Password: any\n• Username: user_credit_profile_poor  Password: any\n\nSee README for the full list of test users.`
    );
    setIsCreatingUser(false);
    setLinkExited(false);
    setFlowState(FlowState.LINK_CONNECT);
  };

  const handleLinkComplete = () => {
    setDebugInfo(
      "Bank accounts connected! Waiting for Plaid to generate your report...\n\nPlaid will send a CRA_REPORT_READY webhook when the report is ready."
    );
    setRestoreError(null);
    setFlowState(FlowState.REPORT_PENDING);
  };

  const handleLinkExit = () => {
    setLinkExited(true);
    setDebugInfo("Plaid Link was closed. You can reopen it or go back.");
  };

  const handleRetryLink = () => {
    setLinkExited(false);
  };

  const renderContent = () => {
    switch (flowState) {
      case FlowState.WELCOME:
        return (
          <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md text-center">
            <div className="flex justify-center mb-4">
              <PlatypusLogo size={120} />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              Welcome to Platypus Lending
            </h2>
            <p className="text-gray-500 mb-6 text-sm">
              Loans for people as unique as us.
            </p>
            <p className="text-gray-600 mb-8 text-sm leading-relaxed">
              Ready to apply for a loan? We'll securely connect to your bank
              account via Plaid to evaluate your application — no credit checks,
              pay stubs, or tax forms required.
            </p>
            <button
              onClick={handleApplyClicked}
              className="w-full bg-mint-600 text-white py-3 px-4 rounded hover:bg-mint-500 font-medium text-lg"
            >
              Apply for a Loan
            </button>
          </div>
        );

      case FlowState.APPLICANT_FORM:
        return (
          <ApplicantForm onSubmit={handleFormSubmit} isLoading={isCreatingUser} />
        );

      case FlowState.LINK_CONNECT:
        if (linkExited) {
          return (
            <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md text-center">
              <div className="text-4xl mb-4">⚠️</div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                Connection Cancelled
              </h2>
              <p className="text-sm text-gray-500 mb-6">
                You closed the bank connection window. You'll need to connect
                your bank to continue with your loan application.
              </p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={handleRetryLink}
                  className="bg-mint-600 text-white py-2 px-5 rounded hover:bg-mint-500 font-medium"
                >
                  Try Again
                </button>
                <button
                  onClick={() => setFlowState(FlowState.APPLICANT_FORM)}
                  className="bg-gray-100 text-gray-700 py-2 px-5 rounded hover:bg-gray-200 border border-gray-300"
                >
                  Go Back
                </button>
              </div>
            </div>
          );
        }
        if (!linkToken) {
          return (
            <div className="flex items-center justify-center gap-2 text-gray-400">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-mint-450"></div>
              <span>Loading...</span>
            </div>
          );
        }
        return (
          <LinkConnect
            linkToken={linkToken}
            onComplete={handleLinkComplete}
            onExit={handleLinkExit}
          />
        );

      // Keys remount ReportPending when it moves to a new report, such as
      // refreshing an expired one.
      case FlowState.REPORT_PENDING:
        return <ReportPending key="initial" initialError={restoreError} />;

      case FlowState.REPORT_REFRESH_PENDING:
        return <ReportPending key="refresh" isRefresh />;

      case FlowState.EMPLOYMENT_REFRESH_PENDING:
        return <ReportPending key="employment-refresh" isEmploymentRefresh />;

      case FlowState.REPORT_READY:
        return <ReportDashboard />;

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <Header />
      <div className="flex items-start justify-center pt-8 pb-8 flex-grow px-4">
        {isInitializing ? (
          <div className="flex items-center justify-center gap-2 text-gray-400 pt-20">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-mint-600"></div>
          </div>
        ) : renderContent()}
      </div>
      <div className="max-w-3xl mx-auto w-full px-4 pb-4">
        <DebugPanel />
      </div>

      {flowState === FlowState.LINK_CONNECT && (
        <div className="fixed bottom-12 left-4 bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-xs z-50 max-w-xs">
          <p className="font-semibold text-gray-700 mb-1">Sandbox credentials</p>
          <p className="font-semibold text-orange-600 mb-2">⚠ To use the credentials below, click "Add new account" in Link and select a non-OAuth bank (e.g. First Platypus Bank).</p>
          <table className="w-full font-mono">
            <thead>
              <tr className="text-gray-400 text-xs">
                <th className="text-left pr-3 font-normal">Username</th>
                <th className="text-left pr-3 font-normal">Password</th>
              </tr>
            </thead>
            <tbody>
              <tr className="text-gray-500">
                <td className="pr-3">user_bank_income</td>
                <td>{"{}"}</td>
              </tr>
              <tr className="text-gray-500">
                <td className="pr-3">user_credit_profile_excellent</td>
                <td>any</td>
              </tr>
              <tr className="text-gray-500">
                <td className="pr-3">user_credit_profile_poor</td>
                <td>any</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Home;
