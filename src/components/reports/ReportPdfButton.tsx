import { usePdfDownload } from "../../lib/usePdfDownload";

const ReportPdfButton: React.FC = () => {
  const { download, downloading, error } = usePdfDownload("/server/reports/pdf", "consumer_report.pdf");

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={download}
        disabled={downloading}
        className="text-sm text-gray-500 hover:text-gray-700 underline disabled:opacity-50"
      >
        {downloading ? "Preparing PDF..." : "Download PDF"}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
};

export default ReportPdfButton;
