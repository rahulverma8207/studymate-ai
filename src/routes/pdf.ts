import { Router } from 'express';
import multer from 'multer';
import { and, asc, desc, eq } from 'drizzle-orm';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { db } from '../db/index.ts';
import {
  chatHistory,
  documentChunks,
  uploadedDocuments,
} from '../db/schema.ts';
import {
  formatGeminiError,
  GEMINI_MODEL,
  getAiClient,
  getDefaultThinkingConfig,
  TUTOR_SYSTEM_INSTRUCTION,
  withRetry,
} from '../lib/gemini.ts';
import {
  chunkPages,
  cosineSimilarity,
  extractPdfPages,
  generateEmbeddings,
  isValidPdfBuffer,
} from '../lib/pdf.ts';
import { recordStudyActivity } from '../lib/progress.ts';

const router = Router();

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10MB strict limit

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdfMime) {
      cb(new Error('Only PDF files (.pdf) are allowed.'));
      return;
    }
    cb(null, true);
  },
});

router.post('/upload', requireAuth, (req: AuthRequest, res) => {
  upload.single('file')(req, res, async (uploadErr: any) => {
    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'PDF exceeds the 10 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: uploadErr.message || 'Invalid PDF upload.' });
      return;
    }

    try {
      const userId = req.dbUser!.id;
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF file to upload.' });
        return;
      }

      if (!isValidPdfBuffer(file.buffer)) {
        res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
        return;
      }

      const subject =
        typeof req.body?.subject === 'string' && req.body.subject.trim()
          ? req.body.subject.trim().slice(0, 80)
          : 'Study Material';

      const { pageCount, pages } = await extractPdfPages(file.buffer);
      if (pages.length === 0) {
        res.status(400).json({
          error:
            'Could not extract selectable text from this PDF. Please upload a text-based PDF.',
        });
        return;
      }

      const chunks = chunkPages(pages, 850, 150).slice(0, 120);
      const vectors = await generateEmbeddings(chunks.map((c) => c.content));

      const [doc] = await db
        .insert(uploadedDocuments)
        .values({
          userId,
          fileName: file.originalname.slice(0, 180),
          subject,
          pageCount,
          fileSizeBytes: file.size,
          chunkCount: chunks.length,
        })
        .returning();

      const chunkRows = chunks.map((chunk, idx) => ({
        documentId: doc.id,
        userId,
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        embedding: vectors[idx] || [],
      }));

      if (chunkRows.length > 0) {
        await db.insert(documentChunks).values(chunkRows);
      }

      await recordStudyActivity({
        userId,
        subject,
        topic: file.originalname.replace(/\.pdf$/i, ''),
        mode: 'pdf_chat',
        durationMinutes: 10,
        scoreDelta: 10,
      });

      res.json({ document: doc });
    } catch (error: any) {
      console.error('PDF upload & indexing failed:', error);
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const documents = await db
      .select()
      .from(uploadedDocuments)
      .where(eq(uploadedDocuments.userId, userId))
      .orderBy(desc(uploadedDocuments.createdAt))
      .limit(30);

    res.json({ documents });
  } catch (error: any) {
    console.error('Failed to load uploaded PDFs:', error);
    res.status(500).json({ error: 'Failed to load uploaded documents.' });
  }
});

router.get('/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const docId = Number(req.params.id);
    if (!Number.isInteger(docId) || docId <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }

    const messages = await db
      .select()
      .from(chatHistory)
      .where(and(eq(chatHistory.userId, userId), eq(chatHistory.documentId, docId)))
      .orderBy(asc(chatHistory.createdAt));

    res.json({ messages });
  } catch (error: any) {
    console.error('Failed to load PDF chat history:', error);
    res.status(500).json({ error: 'Failed to load document conversation.' });
  }
});

router.post('/:id/ask', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const docId = Number(req.params.id);
    const { question, language = 'english' } = req.body ?? {};

    if (!Number.isInteger(docId) || docId <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a question about the uploaded PDF.' });
      return;
    }

    const [doc] = await db
      .select()
      .from(uploadedDocuments)
      .where(and(eq(uploadedDocuments.id, docId), eq(uploadedDocuments.userId, userId)))
      .limit(1);

    if (!doc) {
      res.status(404).json({ error: 'Uploaded PDF not found.' });
      return;
    }

    const chunks = await db
      .select()
      .from(documentChunks)
      .where(
        and(eq(documentChunks.documentId, docId), eq(documentChunks.userId, userId))
      );

    if (chunks.length === 0) {
      res.status(400).json({ error: 'This document has no indexed text chunks.' });
      return;
    }

    const cleanQuestion = question.trim().slice(0, 1000);
    const validLang = ['english', 'hindi', 'bilingual'].includes(language)
      ? language
      : 'english';

    const [queryVector] = await generateEmbeddings([cleanQuestion]);

    const ranked = chunks
      .map((chunk) => ({
        chunk,
        similarity: cosineSimilarity(queryVector || [], chunk.embedding || []),
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 6);

    const contextBlocks = ranked
      .map(
        (item, idx) =>
          `[Excerpt ${idx + 1} — Page ${item.chunk.pageNumber}]\n${item.chunk.content}`
      )
      .join('\n\n---\n\n');

    const langDirective =
      validLang === 'hindi'
        ? 'Answer in clear, simple Hindi (Devanagari script).'
        : validLang === 'bilingual'
        ? 'Answer in clear English followed by a concise Hindi summary.'
        : 'Answer in clear, simple English.';

    const prompt = `Document Name: ${doc.fileName} (${doc.pageCount} pages)
Student Question: ${cleanQuestion}
Language: ${langDirective}

Relevant Excerpts Retrieved from the Uploaded Document:
${contextBlocks}

STRICT INSTRUCTIONS:
1. Answer ONLY using the facts explicitly present in the Retrieved Excerpts above.
2. Always include inline page references like (Page 3) or [Page 4] for every key fact you cite.
3. NEVER invent, extrapolate, or bring outside facts that are not in the excerpts.
4. If the retrieved excerpts do NOT contain the answer to the student's question, clearly state: "This information is not available in the uploaded document (${doc.fileName})."`;

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
          thinkingConfig: getDefaultThinkingConfig(),
        },
      })
    );

    const answer = response.text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'AI returned an empty answer. Please retry.' });
      return;
    }

    const citations = ranked.slice(0, 4).map((item) => ({
      pageNumber: item.chunk.pageNumber,
      excerpt:
        item.chunk.content.slice(0, 180) +
        (item.chunk.content.length > 180 ? '...' : ''),
    }));

    const [userMsg] = await db
      .insert(chatHistory)
      .values({
        userId,
        documentId: doc.id,
        topic: doc.fileName,
        role: 'user',
        content: cleanQuestion,
        language: validLang,
        level: 'intermediate',
      })
      .returning();

    const [assistantMsg] = await db
      .insert(chatHistory)
      .values({
        userId,
        documentId: doc.id,
        topic: doc.fileName,
        role: 'assistant',
        content: answer,
        citations,
        language: validLang,
        level: 'intermediate',
      })
      .returning();

    res.json({ messages: [userMsg, assistantMsg] });
  } catch (error: any) {
    console.error('PDF Q&A failed:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const docId = Number(req.params.id);
    if (!Number.isInteger(docId) || docId <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }

    await db
      .delete(uploadedDocuments)
      .where(and(eq(uploadedDocuments.id, docId), eq(uploadedDocuments.userId, userId)));

    res.json({ deleted: true });
  } catch (error: any) {
    console.error('Failed to delete document:', error);
    res.status(500).json({ error: 'Failed to delete uploaded PDF.' });
  }
});

export default router;
