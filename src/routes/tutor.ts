import { Router } from 'express';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { db } from '../db/index.ts';
import { chatHistory, studySessions } from '../db/schema.ts';
import {
  formatGeminiError,
  GEMINI_MODEL,
  getAiClient,
  getDefaultThinkingConfig,
  TUTOR_SYSTEM_INSTRUCTION,
  withRetry,
} from '../lib/gemini.ts';
import { recordStudyActivity } from '../lib/progress.ts';

const router = Router();

router.get('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessions = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.userId, userId), eq(studySessions.mode, 'tutor')))
      .orderBy(desc(studySessions.createdAt))
      .limit(30);

    res.json({ sessions });
  } catch (error: any) {
    console.error('Failed to fetch tutor sessions:', error);
    res.status(500).json({ error: 'Failed to load tutor sessions.' });
  }
});

router.get('/sessions/:sessionId/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }

    const messages = await db
      .select()
      .from(chatHistory)
      .where(
        and(
          eq(chatHistory.userId, userId),
          eq(chatHistory.sessionId, sessionId),
          isNull(chatHistory.documentId)
        )
      )
      .orderBy(asc(chatHistory.createdAt));

    res.json({ messages });
  } catch (error: any) {
    console.error('Failed to fetch session messages:', error);
    res.status(500).json({ error: 'Failed to load messages.' });
  }
});

router.post('/explain', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const {
      subject = 'General',
      topic,
      level = 'beginner',
      language = 'english',
      includeCode = false,
    } = req.body ?? {};

    if (typeof topic !== 'string' || topic.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a topic or question to explain.' });
      return;
    }

    const cleanTopic = topic.trim().slice(0, 500);
    const cleanSubject = typeof subject === 'string' && subject.trim() ? subject.trim().slice(0, 80) : 'General';
    const validLevel = ['beginner', 'intermediate', 'advanced'].includes(level) ? level : 'beginner';
    const validLang = ['english', 'hindi', 'bilingual'].includes(language) ? language : 'english';

    const languageDirective =
      validLang === 'hindi'
        ? 'Write the entire explanation clearly in simple Hindi (Devanagari script), keeping technical terms in English brackets where helpful.'
        : validLang === 'bilingual'
        ? 'Provide a clear explanation in simple English first, followed by a concise Hindi (Devanagari + simple Hinglish terms) explanation section so the student understands effortlessly in both languages.'
        : 'Write the explanation in clear, simple English.';

    const prompt = `Subject: ${cleanSubject}
Topic / Question: ${cleanTopic}
Target Difficulty Level: ${validLevel}
Language Requirement: ${languageDirective}
${includeCode ? 'Include clean, well-commented programming code examples to illustrate how this works in practice.' : 'If this is a programming or technical concept, include a clean code example.'}

Structure your Markdown response cleanly with:
1. **Simple Overview** (intuitive 2-3 sentence hook)
2. **Step-by-Step Explanation** (adapted strictly to ${validLevel} level)
3. **Real-World Example & Practical Application**
${includeCode ? '4. **Code Example** (annotated, runnable snippet)\n5. **Quick Summary & Important Points** (3-5 bullet takeaways)' : '4. **Quick Summary & Important Points** (3-5 bullet takeaways)'}`;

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

    const explanation = response.text?.trim();
    if (!explanation) {
      res.status(502).json({ error: 'AI did not return an explanation. Please try again.' });
      return;
    }

    const session = await recordStudyActivity({
      userId,
      subject: cleanSubject,
      topic: cleanTopic,
      mode: 'tutor',
      difficulty: validLevel,
      language: validLang,
      durationMinutes: 15,
      scoreDelta: 15,
    });

    const [userMsg] = await db
      .insert(chatHistory)
      .values({
        userId,
        sessionId: session.id,
        topic: cleanTopic,
        role: 'user',
        content: cleanTopic,
        language: validLang,
        level: validLevel,
      })
      .returning();

    const [assistantMsg] = await db
      .insert(chatHistory)
      .values({
        userId,
        sessionId: session.id,
        topic: cleanTopic,
        role: 'assistant',
        content: explanation,
        language: validLang,
        level: validLevel,
      })
      .returning();

    res.json({
      session,
      messages: [userMsg, assistantMsg],
    });
  } catch (error: any) {
    console.error('Tutor explain failed:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const {
      sessionId,
      message,
      level = 'beginner',
      language = 'english',
    } = req.body ?? {};

    const parsedSessionId = Number(sessionId);
    if (!Number.isInteger(parsedSessionId) || parsedSessionId <= 0) {
      res.status(400).json({ error: 'Valid session ID is required for follow-up chat.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Follow-up question cannot be empty.' });
      return;
    }

    const [session] = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.id, parsedSessionId), eq(studySessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Study session not found.' });
      return;
    }

    const history = await db
      .select()
      .from(chatHistory)
      .where(
        and(
          eq(chatHistory.userId, userId),
          eq(chatHistory.sessionId, parsedSessionId),
          isNull(chatHistory.documentId)
        )
      )
      .orderBy(asc(chatHistory.createdAt));

    const cleanMessage = message.trim().slice(0, 1000);
    const validLevel = ['beginner', 'intermediate', 'advanced'].includes(level)
      ? level
      : session.difficulty;
    const validLang = ['english', 'hindi', 'bilingual'].includes(language)
      ? language
      : session.language;

    const languageDirective =
      validLang === 'hindi'
        ? 'Reply in simple Hindi (Devanagari script).'
        : validLang === 'bilingual'
        ? 'Reply in simple English followed by a concise Hindi summary.'
        : 'Reply in simple English.';

    const contents = [
      ...history.slice(-10).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      {
        role: 'user',
        parts: [
          {
            text: `[Difficulty: ${validLevel} | ${languageDirective}]\n\n${cleanMessage}`,
          },
        ],
      },
    ];

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
          thinkingConfig: getDefaultThinkingConfig(),
        },
      })
    );

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'AI returned an empty reply. Please try again.' });
      return;
    }

    const [userMsg] = await db
      .insert(chatHistory)
      .values({
        userId,
        sessionId: session.id,
        topic: session.topic,
        role: 'user',
        content: cleanMessage,
        language: validLang,
        level: validLevel,
      })
      .returning();

    const [assistantMsg] = await db
      .insert(chatHistory)
      .values({
        userId,
        sessionId: session.id,
        topic: session.topic,
        role: 'assistant',
        content: reply,
        language: validLang,
        level: validLevel,
      })
      .returning();

    res.json({ messages: [userMsg, assistantMsg] });
  } catch (error: any) {
    console.error('Tutor chat failed:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.delete('/sessions/:sessionId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }

    await db
      .delete(chatHistory)
      .where(and(eq(chatHistory.userId, userId), eq(chatHistory.sessionId, sessionId)));

    await db
      .delete(studySessions)
      .where(and(eq(studySessions.id, sessionId), eq(studySessions.userId, userId)));

    res.json({ deleted: true });
  } catch (error: any) {
    console.error('Failed to delete tutor session:', error);
    res.status(500).json({ error: 'Failed to delete session.' });
  }
});

export default router;
