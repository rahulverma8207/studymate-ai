import { Router } from 'express';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { updateUserProfile } from '../db/users.ts';

const router = Router();

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

router.put('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const {
      displayName,
      preferredLanguage,
      preferredLevel,
      dailyGoalMinutes,
      themePreference,
      targetExam,
      bio,
    } = req.body ?? {};

    const updates: Record<string, unknown> = {};

    if (typeof displayName === 'string' && displayName.trim().length > 0) {
      updates.displayName = displayName.trim().slice(0, 80);
    }
    if (
      preferredLanguage === 'english' ||
      preferredLanguage === 'hindi' ||
      preferredLanguage === 'bilingual'
    ) {
      updates.preferredLanguage = preferredLanguage;
    }
    if (
      preferredLevel === 'beginner' ||
      preferredLevel === 'intermediate' ||
      preferredLevel === 'advanced'
    ) {
      updates.preferredLevel = preferredLevel;
    }
    if (
      typeof dailyGoalMinutes === 'number' &&
      Number.isFinite(dailyGoalMinutes) &&
      dailyGoalMinutes >= 10 &&
      dailyGoalMinutes <= 480
    ) {
      updates.dailyGoalMinutes = Math.round(dailyGoalMinutes);
    }
    if (themePreference === 'light' || themePreference === 'dark') {
      updates.themePreference = themePreference;
    }
    if (typeof targetExam === 'string') {
      updates.targetExam = targetExam.trim().slice(0, 120);
    }
    if (typeof bio === 'string') {
      updates.bio = bio.trim().slice(0, 400);
    }

    const updated = await updateUserProfile(dbUser.id, updates);
    res.json({ user: updated });
  } catch (error: any) {
    console.error('Failed to update user profile:', error);
    res.status(500).json({ error: error.message || 'Failed to update profile' });
  }
});

export default router;
