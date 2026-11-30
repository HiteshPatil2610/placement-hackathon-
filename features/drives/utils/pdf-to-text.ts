/**
 * A PDF's text, read in the browser. The library is loaded only when an
 * admin picks a file, and the file never leaves their machine: only the text
 * goes to the server to be read (`readJobDescriptionText`).
 */

export const PDF_SIZE_LIMIT = 10 * 1024 * 1024;

export class PdfTextError extends Error {}

export async function pdfToText(file: File): Promise<{ text: string; pages: number }> {
  if (file.size > PDF_SIZE_LIMIT) throw new PdfTextError("That PDF is over 10 MB. Use the JD file itself, or paste its text.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  // "%PDF-": the file really is a PDF, whatever its name says.
  const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  if (!isPdf) throw new PdfTextError("That file is not a PDF. Choose a .pdf file, or paste the text.");

  let result: { text: string; totalPages: number };
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    result = await extractText(pdf, { mergePages: true });
  } catch {
    throw new PdfTextError("Could not open that PDF. It may be damaged or password-protected; paste the text instead.");
  }

  const text = result.text.trim();
  if (text.length < 20) {
    throw new PdfTextError("That PDF has no readable text (it may be a scanned image). Paste the text instead.");
  }
  return { text, pages: result.totalPages };
}
