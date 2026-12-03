import { useAppContext } from "../../context/AppContext";
import { showAsCurrency } from "../../lib/utils";
import IncomeStreamCard from "./IncomeStreamCard";
import ProductErrors from "./ProductErrors";
import { productErrors } from "../../lib/report";

const IncomeInsightsView: React.FC = () => {
  const { incomeInsights } = useAppContext();

  if (!incomeInsights) {
    return (
      <p className="text-gray-500 text-sm py-4">
        No income insights data available.
      </p>
    );
  }

  const streams = incomeInsights.attributes?.income_streams ?? [];
  const summary = incomeInsights.attributes?.user_summary?.income_metrics?.find(
    (metrics) => (metrics.iso_currency_code ?? "USD") === "USD"
  );
  const activeStreamCount = streams.filter((stream) => stream.insights?.status === "ACTIVE").length;

  const summaryStats = [
    { value: summary?.projected?.monthly?.gross_income, label: "projected gross/mo", currency: true },
    { value: summary?.current?.monthly?.gross_income, label: "current gross/mo", currency: true },
    { value: streams.length, label: "income streams", currency: false },
    { value: activeStreamCount, label: "active streams", currency: false },
  ];

  return (
    <div className="space-y-6">
      <ProductErrors product={incomeInsights} />

      {summary && (
        <div className="bg-mint-100 border border-mint-200 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-mint-700 mb-3">
            Income Summary
          </h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {summaryStats.map(({ value, label, currency }) =>
              value != null ? (
                <div key={label}>
                  <p className="text-2xl font-bold text-mint-600">
                    {currency ? showAsCurrency(value) : value}
                  </p>
                  <p className="text-xs text-mint-500">{label}</p>
                </div>
              ) : null
            )}
          </div>
        </div>
      )}

      {streams.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-3">
            Income Streams
          </h3>
          <div className="space-y-3">
            {streams.map((stream) => (
              <IncomeStreamCard
                key={stream.income_stream_id}
                description={stream.description}
                category={stream.insights?.income_category?.secondary ?? stream.insights?.income_category?.primary ?? "UNKNOWN"}
                payFrequency={stream.insights?.pay_frequency ?? undefined}
                status={stream.insights?.status ?? undefined}
                projectedMonthlyIncome={stream.income_metrics?.projected?.monthly?.gross_income ?? undefined}
                currentMonthlyIncome={stream.income_metrics?.current?.monthly?.gross_income ?? undefined}
                providerName={stream.insights?.income_provider?.name ?? undefined}
              />
            ))}
          </div>
        </div>
      )}

      {streams.length === 0 && !productErrors(incomeInsights).length && (
        <p className="text-sm text-gray-500">No income streams detected.</p>
      )}
    </div>
  );
};

export default IncomeInsightsView;
