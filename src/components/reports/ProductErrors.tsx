import { productErrors } from "../../lib/report";
import { CraProductError } from "../../lib/types";

// /cra/report/get returns HTTP 200 even when some products failed to generate;
// each failed product lists its errors.
const ProductErrors: React.FC<{ product: { errors?: (CraProductError | null)[] } }> = ({ product }) => {
  const errors = productErrors(product);
  if (!errors.length) return null;

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded p-3 space-y-1">
      <p className="text-sm text-yellow-800 font-medium">This product didn't generate</p>
      {errors.map((error, i) => (
        <p key={i} className="text-xs text-yellow-700">
          <span className="font-mono">{error.error_code}</span>
          {error.error_message && <> — {error.error_message}</>}
        </p>
      ))}
    </div>
  );
};

export default ProductErrors;
