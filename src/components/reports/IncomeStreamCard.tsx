import { showAsCurrency, formatCategory } from "../../lib/utils";

interface IncomeStreamCardProps {
  description: string;
  category: string;
  payFrequency?: string;
  status?: string;
  projectedMonthlyIncome?: number;
  currentMonthlyIncome?: number;
  providerName?: string;
}

const IncomeStreamCard: React.FC<IncomeStreamCardProps> = ({
  description,
  category,
  payFrequency,
  status,
  projectedMonthlyIncome,
  currentMonthlyIncome,
  providerName,
}) => {
  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
      <div className="flex justify-between items-start">
        <div className="flex-1 min-w-0 mr-4">
          <p className="font-medium text-gray-800 truncate">{description}</p>
          {providerName && (
            <p className="text-xs text-gray-500">{providerName}</p>
          )}
          <div className="flex items-center gap-3 mt-1">
            {category.toUpperCase() !== "UNKNOWN" && (
              <span className="text-xs bg-mint-100 text-mint-600 px-2 py-0.5 rounded-full">
                {formatCategory(category)}
              </span>
            )}
            {payFrequency && payFrequency.toUpperCase() !== "UNKNOWN" && (
              <span className="text-xs text-gray-500">
                {formatCategory(payFrequency)}
              </span>
            )}
            {status && status.toUpperCase() !== "UNKNOWN" && (
              <span className="text-xs text-gray-400">
                {formatCategory(status)}
              </span>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          {projectedMonthlyIncome != null && (
            <div>
              <p className="font-semibold text-gray-800">
                {showAsCurrency(projectedMonthlyIncome)}
              </p>
              <p className="text-xs text-gray-500">projected gross/mo</p>
            </div>
          )}
          {currentMonthlyIncome != null && (
            <p className="text-xs text-gray-500 mt-1">
              current {showAsCurrency(currentMonthlyIncome)}/mo
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default IncomeStreamCard;
