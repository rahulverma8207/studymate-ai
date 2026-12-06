import { Router } from 'express';
import { Type } from '@google/genai';
import { and, desc, eq } from 'drizzle-orm';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { db } from '../db/index.ts';
import { studyNotes } from '../db/schema.ts';
import {
  formatGeminiError,
  GEMINI_MODEL,
  getAiClient,
  getDefaultThinkingConfig,
  TUTOR_SYSTEM_INSTRUCTION,
  withRetry,
} from '../lib/gemini.ts';
import { buildNotePdfBuffer } from '../lib/pdf-generator.ts';
import { recordStudyActivity } from '../lib/progress.ts';

const router = Router();

interface GeneratedNotePayload {
  summary: string;
  definitions: Array<{ term: string; definition: string }>;
  keyPoints: string[];
  examples: Array<{ title: string; content: string; code?: string }>;
  fullMarkdown: string;
}

router.post('/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const {
      subject = 'General',
      topic,
      format = 'detailed',
      language = 'english',
      sourceContent = '',
    } = req.body ?? {};

    if (typeof topic !== 'string' || topic.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a topic for your study notes.' });
      return;
    }

    const cleanSubject = typeof subject === 'string' && subject.trim() ? subject.trim().slice(0, 80) : 'General';
    const cleanTopic = topic.trim().slice(0, 200);
    const validFormat = format === 'short' ? 'short' : 'detailed';
    const validLang = ['english', 'hindi', 'bilingual'].includes(language) ? language : 'english';
    const cleanSource = typeof sourceContent === 'string' ? sourceContent.trim().slice(0, 12000) : '';

    const langDirective =
      validLang === 'hindi'
        ? 'Write the study notes in clear, simple Hindi (Devanagari script).'
        : validLang === 'bilingual'
        ? 'Write the study notes in clear English with helpful Hindi explanations for key terms and summary.'
        : 'Write the study notes in crisp, student-friendly English.';

    const depthDirective =
      validFormat === 'short'
        ? 'Keep this concise for quick revision: 1 crisp paragraph summary, 3-4 essential definitions, 5 high-yield key points, and 1-2 brief examples.'
        : 'Make this comprehensive for deep mastery: thorough multi-paragraph summary, 5-7 clear definitions, 7-10 structured key points, and 2-3 detailed practical/code examples.';

    const prompt = `Create well-organized study notes on:
Subject: ${cleanSubject}
Topic: ${cleanTopic}
Format: ${validFormat}
Language: ${langDirective}
Depth: ${depthDirective}
${cleanSource ? `\nReference Material to Summarize & Structure:\n"""\n${cleanSource}\n"""\n` : ''}

Include:
- summary: cohesive overview
- definitions: array of { term, definition }
- keyPoints: array of key takeaway bullets
- examples: array of { title, content, code (optional if programming/technical) }
- fullMarkdown: complete formatted Markdown version of the notes for reading.`;

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
          thinkingConfig: getDefaultThinkingConfig(),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
              },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              examples: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    code: { type: Type.STRING },
                  },
                  required: ['title', 'content'],
                },
              },
              fullMarkdown: { type: Type.STRING },
            },
            required: ['summary', 'definitions', 'keyPoints', 'examples', 'fullMarkdown'],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text || '{}') as Partial<GeneratedNotePayload>;
    if (!parsed.summary) {
      res.status(502).json({ error: 'AI could not generate notes. Please retry.' });
      return;
    }

    const [note] = await db
      .insert(studyNotes)
      .values({
        userId,
        subject: cleanSubject,
        topic: cleanTopic,
        format: validFormat,
        language: validLang,
        summary: parsed.summary,
        definitions: Array.isArray(parsed.definitions) ? parsed.definitions : [],
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        examples: Array.isArray(parsed.examples) ? parsed.examples : [],
        fullMarkdown: parsed.fullMarkdown || parsed.summary,
      })
      .returning();

    await recordStudyActivity({
      userId,
      subject: cleanSubject,
      topic: cleanTopic,
      mode: 'notes',
      difficulty: validFormat === 'short' ? 'beginner' : 'intermediate',
      language: validLang,
      durationMinutes: validFormat === 'short' ? 10 : 20,
      scoreDelta: 15,
    });

    res.json({ note });
  } catch (error: any) {
    console.error('Notes generation failed:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const notes = await db
      .select()
      .from(studyNotes)
      .where(eq(studyNotes.userId, userId))
      .orderBy(desc(studyNotes.createdAt))
      .limit(50);

    res.json({ notes });
  } catch (error: any) {
    console.error('Failed to load notes:', error);
    res.status(500).json({ error: 'Failed to load study notes.' });
  }
});

router.get('/:id/pdf', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const noteId = Number(req.params.id);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const [note] = await db
      .select()
      .from(studyNotes)
      .where(and(eq(studyNotes.id, noteId), eq(studyNotes.userId, userId)))
      .limit(1);

    if (!note) {
      res.status(404).json({ error: 'Study note not found.' });
      return;
    }

    const pdfBuffer = await buildNotePdfBuffer(note);
    const safeFilename = note.topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'studymate-notes';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFilename}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (error: any) {
    console.error('Failed to generate note PDF:', error);
    res.status(500).json({ error: 'Failed to export note as PDF.' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const noteId = Number(req.params.id);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    await db
      .delete(studyNotes)
      .where(and(eq(studyNotes.id, noteId), eq(studyNotes.userId, userId)));

    res.json({ deleted: true });
  } catch (error: any) {
    console.error('Failed to delete note:', error);
    res.status(500).json({ error: 'Failed to delete study note.' });
  }
});

export default router;
