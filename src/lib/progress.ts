import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { learningProgress, studySessions } from '../db/schema.ts';

export async function recordStudyActivity(params: {
  userId: number;
  subject: string;
  topic: string;
  mode: 'tutor' | 'quiz' | 'notes' | 'pdf_chat';
  difficulty?: string;
  language?: string;
  durationMinutes?: number;
  scoreDelta?: number;
  explicitScore?: number;
}) {
  const {
    userId,
    subject,
    topic,
    mode,
    difficulty = 'beginner',
    language = 'english',
    durationMinutes = 15,
    scoreDelta = 12,
    explicitScore,
  } = params;

  try {
    const [session] = await db
      .insert(studySessions)
      .values({
        userId,
        subject: subject.trim() || 'General',
        topic: topic.trim(),
        mode,
        difficulty,
        language,
        durationMinutes,
      })
      .returning();

    const existing = await db
      .select()
      .from(learningProgress)
      .where(
        and(
          eq(learningProgress.userId, userId),
          eq(learningProgress.subject, subject.trim() || 'General'),
          eq(learningProgress.topic, topic.trim())
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextScore =
        typeof explicitScore === 'number'
          ? Math.round((current.masteryScore * 0.4 + explicitScore * 0.6))
          : Math.min(100, current.masteryScore + scoreDelta);

      const status =
        nextScore >= 75
          ? 'completed'
          : nextScore < 55
          ? 'needs_review'
          : 'in_progress';

      await db
        .update(learningProgress)
        .set({
          masteryScore: Math.max(0, Math.min(100, nextScore)),
          status,
          sessionsCount: current.sessionsCount + 1,
          lastStudiedAt: new Date(),
        })
        .where(eq(learningProgress.id, current.id));
    } else {
      const initialScore =
        typeof explicitScore === 'number'
          ? Math.max(0, Math.min(100, explicitScore))
          : Math.min(100, 40 + scoreDelta);

      const status =
        initialScore >= 75
          ? 'completed'
          : initialScore < 55
          ? 'needs_review'
          : 'in_progress';

      await db.insert(learningProgress).values({
        userId,
        subject: subject.trim() || 'General',
        topic: topic.trim(),
        masteryScore: initialScore,
        status,
        sessionsCount: 1,
        lastStudiedAt: new Date(),
      });
    }

    return session;
  } catch (error) {
    console.error('Failed to record study activity:', error);
    throw new Error('Database query failed while recording progress.', {
      cause: error,
    });
  }
}
