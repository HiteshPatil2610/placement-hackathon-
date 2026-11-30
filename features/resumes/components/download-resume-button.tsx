"use client";

import { Download } from "lucide-react";

/**
 * Opens the browser's print dialog on the resume page; the student picks
 * "Save as PDF". The PDF is made on their own device, so no file is
 * generated or stored on the server.
 */
export function DownloadResumeButton({ fileName }: { fileName: string }) {
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        // The browser suggests the document title as the PDF's file name.
        const previous = document.title;
        document.title = fileName;
        window.print();
        document.title = previous;
      }}
      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
    >
      <Download size={16} aria-hidden /> Download PDF
    </button>
  );
}
