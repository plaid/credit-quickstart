import { NetworkInsightsData } from "../../lib/types";
import { formatAttributeValue } from "../../lib/utils";
import ProductErrors from "./ProductErrors";
import { productErrors } from "../../lib/report";

interface NetworkInsightsViewProps {
  data: NetworkInsightsData | null;
}

const NetworkInsightsView: React.FC<NetworkInsightsViewProps> = ({ data }) => {
  if (!data) {
    return (
      <div className="text-center py-10 text-gray-400">
        <p className="text-sm">Network Insights data is not available for this report.</p>
        <p className="text-xs mt-1">This beta feature may not be enabled for your account.</p>
      </div>
    );
  }

  const generatedTime = data.metadata?.generated_time;
  const attributeEntries = data.attributes ? Object.entries(data.attributes) : [];

  return (
    <div className="space-y-6">
      <ProductErrors product={data} />
      {generatedTime && (
        <p className="text-xs text-gray-400">
          Generated: <span className="font-medium text-gray-600">{new Date(generatedTime).toLocaleString()}</span>
        </p>
      )}

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-800 mb-1">About Network Insights</h3>
        <p className="text-xs text-blue-700">
          Differentiated risk signals based on a user's connection history, including services not
          consistently reported to traditional credit bureaus — such as rent, BNPL, cash advances,
          and earned wage access.
        </p>
      </div>

      {attributeEntries.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Network Attributes</h3>
          <div className="rounded border border-gray-200 divide-y divide-gray-100">
            {attributeEntries.map(([key, value]) => (
              <div key={key} className="flex gap-4 px-3 py-1.5">
                <span className="font-mono text-xs text-gray-500 flex-1 min-w-0 break-all">{key}</span>
                <span className="font-mono text-xs text-gray-800 shrink-0 text-right">{formatAttributeValue(value)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {attributeEntries.length === 0 && !productErrors(data).length && (
        <p className="text-sm text-gray-400 text-center py-6">No network attribute data returned.</p>
      )}
    </div>
  );
};

export default NetworkInsightsView;
