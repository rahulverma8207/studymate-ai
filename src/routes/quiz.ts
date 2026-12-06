import { Router } from 'express';
import { Type } from '@google/genai';
import { and, asc, desc, eq } from 'drizzle-orm';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { db } from '../db/index.ts';
import { quizQuestions, quizResults, quizzes } from '../db/schema.ts';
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

interface GeneratedQuestion {
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

router.post('/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const {
      subject = 'Computer Science',
      topic,
      difficulty = 'medium',
      questionCount = 5,
      language = 'english',
    } = req.body ?? {};

    if (typeof topic !== 'string' || topic.trim().length < 2) {
      res.status(400).json({ error: 'Please specify a topic for the quiz.' });
      return;
    }

    const cleanSubject = typeof subject === 'string' && subject.trim() ? subject.trim().slice(0, 80) : 'General';
    const cleanTopic = topic.trim().slice(0, 200);
    const validDifficulty = ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';
    const validCount = Math.min(15, Math.max(3, Number(questionCount) || 5));
    const validLang = ['english', 'hindi', 'bilingual'].includes(language) ? language : 'english';

    const langRule =
      validLang === 'hindi'
        ? 'Write questions, options, and explanations in simple Hindi (Devanagari script).'
        : validLang === 'bilingual'
        ? 'Write questions in clear English with Hindi explanation notes where helpful.'
        : 'Write questions, options, and explanations in clear English.';

    const prompt = `Generate exactly ${validCount} multiple-choice questions for a student.
Subject: ${cleanSubject}
Topic: ${cleanTopic}
Difficulty: ${validDifficulty}
${langRule}

Rules:
- Each question must have exactly 4 distinct options.
- Only one option is correct (correctIndex 0, 1, 2, or 3).
- Provide a clear, educational explanation of why the correct answer is right and why common misconceptions are wrong.`;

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
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionText: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['questionText', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text || '{}') as {
      questions?: GeneratedQuestion[];
    };

    const rawQuestions = (parsed.questions || []).slice(0, validCount);
    if (rawQuestions.length === 0) {
      res.status(502).json({ error: 'Failed to generate valid quiz questions. Please retry.' });
      return;
    }

    const [createdQuiz] = await db
      .insert(quizzes)
      .values({
        userId,
        subject: cleanSubject,
        topic: cleanTopic,
        difficulty: validDifficulty,
        questionCount: rawQuestions.length,
      })
      .returning();

    const normalizedQuestions = rawQuestions.map((q, idx) => {
      const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
      while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
      const cIdx =
        typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4
          ? q.correctIndex
          : 0;
      return {
        quizId: createdQuiz.id,
        questionText: q.questionText || `Question ${idx + 1}`,
        options: opts,
        correctIndex: cIdx,
        explanation: q.explanation || 'Review the core concept for this topic.',
        orderIndex: idx,
      };
    });

    const insertedQuestions = await db
      .insert(quizQuestions)
      .values(normalizedQuestions)
      .returning();

    res.json({
      quiz: createdQuiz,
      questions: insertedQuestions.map((q) => ({
        id: q.id,
        quizId: q.quizId,
        questionText: q.questionText,
        options: q.options,
        orderIndex: q.orderIndex,
      })),
    });
  } catch (error: any) {
    console.error('Quiz generation failed:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const quizId = Number(req.params.id);
    if (!Number.isInteger(quizId) || quizId <= 0) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }

    const [quiz] = await db
      .select()
      .from(quizzes)
      .where(and(eq(quizzes.id, quizId), eq(quizzes.userId, userId)))
      .limit(1);

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }

    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(asc(quizQuestions.orderIndex));

    const { answers } = req.body ?? {};
    if (!Array.isArray(answers) || answers.length !== questions.length) {
      res.status(400).json({ error: 'Please answer all questions before submitting.' });
      return;
    }

    let score = 0;
    const cleanAnswers = answers.map((a) => (typeof a === 'number' ? a : -1));
    const breakdown = questions.map((q, idx) => {
      const selectedIndex = cleanAnswers[idx];
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) score++;
      return {
        questionId: q.id,
        questionText: q.questionText,
        options: q.options,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const totalQuestions = questions.length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

    const [result] = await db
      .insert(quizResults)
      .values({
        userId,
        quizId,
        score,
        totalQuestions,
        percentage,
        answers: cleanAnswers,
      })
      .returning();

    await recordStudyActivity({
      userId,
      subject: quiz.subject,
      topic: quiz.topic,
      mode: 'quiz',
      difficulty: quiz.difficulty,
      durationMinutes: Math.max(5, totalQuestions * 2),
      explicitScore: percentage,
    });

    res.json({
      result,
      quiz,
      breakdown,
    });
  } catch (error: any) {
    console.error('Quiz submission failed:', error);
    res.status(500).json({ error: 'Failed to grade and save quiz result.' });
  }
});

router.get('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const userQuizzes = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.userId, userId))
      .orderBy(desc(quizzes.createdAt))
      .limit(30);

    const results = await db
      .select()
      .from(quizResults)
      .where(eq(quizResults.userId, userId))
      .orderBy(desc(quizResults.completedAt))
      .limit(50);

    const resultMap = new Map<number, typeof results[number]>();
    for (const r of results) {
      if (!resultMap.has(r.quizId)) {
        resultMap.set(r.quizId, r);
      }
    }

    const history = userQuizzes.map((q) => ({
      ...q,
      latestResult: resultMap.get(q.id) ?? null,
    }));

    res.json({ history, results });
  } catch (error: any) {
    console.error('Quiz history fetch failed:', error);
    res.status(500).json({ error: 'Failed to load quiz history.' });
  }
});

router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const quizId = Number(req.params.id);
    if (!Number.isInteger(quizId) || quizId <= 0) {
      res.status(400).json({ error: 'Invalid quiz ID.' });
      return;
    }

    const [quiz] = await db
      .select()
      .from(quizzes)
      .where(and(eq(quizzes.id, quizId), eq(quizzes.userId, userId)))
      .limit(1);

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }

    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(asc(quizQuestions.orderIndex));

    const [latestResult] = await db
      .select()
      .from(quizResults)
      .where(and(eq(quizResults.quizId, quizId), eq(quizResults.userId, userId)))
      .orderBy(desc(quizResults.completedAt))
      .limit(1);

    res.json({
      quiz,
      questions: questions.map((q) => ({
        id: q.id,
        quizId: q.quizId,
        questionText: q.questionText,
        options: q.options,
        orderIndex: q.orderIndex,
      })),
      latestResult: latestResult ?? null,
    });
  } catch (error: any) {
    console.error('Quiz detail fetch failed:', error);
    res.status(500).json({ error: 'Failed to load quiz.' });
  }
});

export default router;
