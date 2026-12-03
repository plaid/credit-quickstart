import { useState } from "react";
import { downloadPdf } from "../../lib/utils";

const ReportPdfButton: React.FC = () => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    setIsDownloading(true);
    setError(null);
    try {
      setError(await downloadPdf("/server/reports/pdf", "consumer_report.pdf"));
    } catch (err) {
      setError("An unexpected error occurred.");
      console.error("Error downloading PDF:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleDownload}
        disabled={isDownloading}
        className="text-sm text-gray-500 hover:text-gray-700 underline disabled:opacity-50"
      >
        {isDownloading ? "Preparing PDF..." : "Download PDF"}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
};

export default ReportPdfButton;
