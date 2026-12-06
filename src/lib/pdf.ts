import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { getAiClient, GEMINI_EMBEDDING_MODEL, withRetry } from './gemini.ts';

const require = createRequire(import.meta.url);

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface TextChunk {
  pageNumber: number;
  chunkIndex: number;
  content: string;
}

let workerInitialized = false;

async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  if (!workerInitialized) {
    try {
      const workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
    } catch {
      // Fallback handled by pdfjs legacy build
    }
    workerInitialized = true;
  }
  return pdfjs;
}

export function isValidPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  const header = buffer.subarray(0, 5).toString('ascii');
  return header === '%PDF-';
}

export async function extractPdfPages(buffer: Buffer): Promise<{
  pageCount: number;
  pages: ExtractedPage[];
}> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;
  const pages: ExtractedPage[] = [];

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdfDoc.getPage(i);
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{ str?: string; hasEOL?: boolean }>;
    let pageText = '';
    for (const item of items) {
      if (item.str) {
        pageText += item.str + (item.hasEOL ? '\n' : ' ');
      }
    }
    const cleaned = pageText.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (cleaned.length > 0) {
      pages.push({ pageNumber: i, text: cleaned });
    }
  }

  return { pageCount, pages };
}

export function chunkPages(
  pages: ExtractedPage[],
  chunkSize = 850,
  overlap = 150
): TextChunk[] {
  const chunks: TextChunk[] = [];
  let globalIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (text.length <= chunkSize) {
      chunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: globalIndex++,
        content: text,
      });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);
      if (end < text.length) {
        const lastSpace = text.lastIndexOf(' ', end);
        if (lastSpace > start + chunkSize * 0.6) {
          end = lastSpace;
        }
      }
      const slice = text.slice(start, end).trim();
      if (slice.length > 30) {
        chunks.push({
          pageNumber: page.pageNumber,
          chunkIndex: globalIndex++,
          content: slice,
        });
      }
      if (end >= text.length) break;
      start = Math.max(start + 1, end - overlap);
    }
  }

  return chunks;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getAiClient();
  const batchSize = 20;
  const allVectors: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await withRetry(() =>
      ai.models.embedContent({
        model: GEMINI_EMBEDDING_MODEL,
        contents: batch,
      })
    );
    const embeddings = result.embeddings ?? [];
    for (const emb of embeddings) {
      allVectors.push(emb.values ?? []);
    }
  }

  return allVectors;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
