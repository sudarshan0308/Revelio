import pdfParse from 'pdf-parse';
import type { Buffer } from 'buffer';

/* ------------------------------------------------------------------ */
/* PDF text extraction                                                */
/* ------------------------------------------------------------------ */

/**
 * Extract plain text from a PDF buffer. Falls back gracefully if the PDF
 * is malformed or pdf-parse cannot handle it.
 */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    const data = await pdfParse(buffer);
    return data.text || '';
  } catch (err) {
    console.warn('[pdf] pdf-parse failed:', (err as Error).message);
    return '';
  }
}

/**
 * Detect whether a filename looks like a PDF.
 */
export function isPdf(filename: string): boolean {
  return /\.(pdf)$/i.test(filename);
}
