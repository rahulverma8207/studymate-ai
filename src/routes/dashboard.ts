import { Router } from 'express';
import { Type } from '@google/genai';
import { desc, eq } from 'drizzle-orm';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { db } from '../db/index.ts';
import {
  learningProgress,
  quizResults,
  quizzes,
  studyNotes,
  studySessions,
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

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;

    const [sessions, progressRows, results, quizRows, noteRows, docRows] =
      await Promise.all([
        db
          .select()
          .from(studySessions)
          .where(eq(studySessions.userId, userId))
          .orderBy(desc(studySessions.createdAt))
          .limit(100),
        db
          .select()
          .from(learningProgress)
          .where(eq(learningProgress.userId, userId))
          .orderBy(desc(learningProgress.lastStudiedAt)),
        db
          .select()
          .from(quizResults)
          .where(eq(quizResults.userId, userId))
          .orderBy(desc(quizResults.completedAt))
          .limit(50),
        db
          .select()
          .from(quizzes)
          .where(eq(quizzes.userId, userId))
          .orderBy(desc(quizzes.createdAt))
          .limit(50),
        db
          .select()
          .from(studyNotes)
          .where(eq(studyNotes.userId, userId))
          .orderBy(desc(studyNotes.createdAt))
          .limit(50),
        db
          .select()
          .from(uploadedDocuments)
          .where(eq(uploadedDocuments.userId, userId))
          .orderBy(desc(uploadedDocuments.createdAt))
          .limit(50),
      ]);

    const totalSessions = sessions.length;
    const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const topicsCompleted = progressRows.filter((p) => p.status === 'completed').length;
    const avgQuizScore =
      results.length > 0
        ? Math.round(
            results.reduce((acc, r) => acc + r.percentage, 0) / results.length
          )
        : 0;

    const weakTopics = progressRows
      .filter((p) => p.masteryScore < 65 || p.status === 'needs_review')
      .slice(0, 6);

    // 7-day study minutes chart
    const today = new Date();
    const dailyChart: Array<{ date: string; label: string; minutes: number; sessions: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const daySessions = sessions.filter(
        (s) => new Date(s.createdAt).toISOString().slice(0, 10) === iso
      );
      dailyChart.push({
        date: iso,
        label,
        minutes: daySessions.reduce((acc, s) => acc + s.durationMinutes, 0),
        sessions: daySessions.length,
      });
    }

    // Subject mastery breakdown
    const subjectMap = new Map<string, { total: number; count: number }>();
    for (const row of progressRows) {
      const existing = subjectMap.get(row.subject) ?? { total: 0, count: 0 };
      subjectMap.set(row.subject, {
        total: existing.total + row.masteryScore,
        count: existing.count + 1,
      });
    }
    const subjectBreakdown = Array.from(subjectMap.entries()).map(([subject, data]) => ({
      subject,
      averageMastery: Math.round(data.total / data.count),
      topicsCount: data.count,
    }));

    // Quiz lookup for recent activities
    const quizById = new Map(quizRows.map((q) => [q.id, q]));

    const recentActivities = [
      ...sessions.slice(0, 8).map((s) => ({
        id: `session-${s.id}`,
        type: s.mode,
        title: s.topic,
        subject: s.subject,
        detail: `${s.durationMinutes} min · ${s.difficulty}`,
        timestamp: s.createdAt,
      })),
      ...results.slice(0, 5).map((r) => {
        const q = quizById.get(r.quizId);
        return {
          id: `quiz-${r.id}`,
          type: 'quiz_result',
          title: q ? q.topic : 'Quiz Assessment',
          subject: q ? q.subject : 'Quiz',
          detail: `Scored ${r.score}/${r.totalQuestions} (${r.percentage}%)`,
          timestamp: r.completedAt,
        };
      }),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    // Deterministic baseline recommendations from user data
    const recommendations: Array<{
      subject: string;
      topic: string;
      reason: string;
      actionMode: 'tutor' | 'quiz' | 'notes';
    }> = [];

    for (const weak of weakTopics.slice(0, 3)) {
      recommendations.push({
        subject: weak.subject,
        topic: weak.topic,
        reason: `Current mastery is ${weak.masteryScore}%. Review step-by-step examples and retake a targeted quiz.`,
        actionMode: 'tutor',
      });
    }

    if (recommendations.length === 0) {
      recommendations.push(
        {
          subject: 'Computer Science',
          topic: 'Data Structures & Recursion',
          reason: 'Build core problem-solving fluency with visual walkthroughs and code samples.',
          actionMode: 'tutor',
        },
        {
          subject: 'Physics',
          topic: 'Laws of Thermodynamics',
          reason: 'Practice conceptual understanding with a 5-question adaptive quiz.',
          actionMode: 'quiz',
        },
        {
          subject: 'Mathematics',
          topic: 'Linear Algebra & Eigenvalues',
          reason: 'Generate concise revision notes with geometric intuition and examples.',
          actionMode: 'notes',
        }
      );
    }

    res.json({
      stats: {
        totalSessions,
        totalMinutes,
        topicsCompleted,
        avgQuizScore,
        totalNotes: noteRows.length,
        totalPdfs: docRows.length,
        totalQuizzes: results.length,
      },
      weakTopics,
      progress: progressRows,
      dailyChart,
      subjectBreakdown,
      recentActivities,
      recommendations,
      quizTrend: results
        .slice(0, 10)
        .reverse()
        .map((r) => ({
          label: quizById.get(r.quizId)?.topic.slice(0, 18) || `Quiz #${r.quizId}`,
          percentage: r.percentage,
          date: r.completedAt,
        })),
    });
  } catch (error: any) {
    console.error('Dashboard aggregation failed:', error);
    res.status(500).json({ error: 'Failed to load dashboard metrics.' });
  }
});

router.post('/recommendations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const progressRows = await db
      .select()
      .from(learningProgress)
      .where(eq(learningProgress.userId, userId))
      .orderBy(desc(learningProgress.lastStudiedAt))
      .limit(20);

    const summaryText =
      progressRows.length > 0
        ? progressRows
            .map((p) => `${p.subject} - ${p.topic}: ${p.masteryScore}% (${p.status})`)
            .join('\n')
        : 'New student starting out across Computer Science, Science, and Mathematics.';

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Based on this student's learning progress and target exam (${req.dbUser?.targetExam || 'General Academic Excellence'}):
${summaryText}

Recommend 4 personalized next study topics. Return JSON.`,
        config: {
          systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
          thinkingConfig: getDefaultThinkingConfig(),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    subject: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    actionMode: { type: Type.STRING },
                  },
                  required: ['subject', 'topic', 'reason', 'actionMode'],
                },
              },
            },
            required: ['recommendations'],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text || '{}');
    res.json({ recommendations: parsed.recommendations || [] });
  } catch (error: any) {
    console.error('AI recommendations failed:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
