import { useState } from "react";
import { downloadPdf } from "./utils";

export const usePdfDownload = (endpoint: string, filename: string) => {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setError(null);
    setDownloading(true);
    try {
      setError(await downloadPdf(endpoint, filename));
    } catch (err) {
      console.error("Error downloading PDF:", err);
      setError("Failed to download PDF.");
    } finally {
      setDownloading(false);
    }
  };

  return { download, downloading, error };
};
