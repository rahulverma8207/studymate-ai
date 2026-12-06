import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth, UserProfile } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { apiFetch } from '../lib/api';

export function SettingsPage() {
  const { profile, getToken, setProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const [preferredLanguage, setPreferredLanguage] = useState<
    'english' | 'hindi' | 'bilingual'
  >(profile?.preferredLanguage || 'english');
  const [preferredLevel, setPreferredLevel] = useState<
    'beginner' | 'intermediate' | 'advanced'
  >(profile?.preferredLevel || 'beginner');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(
    profile?.dailyGoalMinutes || 45
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setPreferredLanguage(profile.preferredLanguage);
      setPreferredLevel(profile.preferredLevel);
      setDailyGoalMinutes(profile.dailyGoalMinutes);
    }
  }, [profile]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile', token, {
        method: 'PUT',
        body: JSON.stringify({
          preferredLanguage,
          preferredLevel,
          dailyGoalMinutes,
          themePreference: theme,
        }),
      });
      setProfile(data.user);
      setMessage('Study preferences saved.');
    } catch (err: any) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Tutor & Workspace Settings
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure your default explanation language, difficulty level, and appearance.
          </p>
        </div>

        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Default Explanation Language
          </label>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['english', 'hindi', 'bilingual'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setPreferredLanguage(lang)}
                className={`flex-1 rounded-md py-2 text-xs font-medium capitalize cursor-pointer ${
                  preferredLanguage === lang
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Default Explanation Depth
          </label>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setPreferredLevel(lvl)}
                className={`flex-1 rounded-md py-2 text-xs font-medium capitalize cursor-pointer ${
                  preferredLevel === lvl
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Daily Study Goal (Minutes)
          </label>
          <input
            type="number"
            min={10}
            max={480}
            step={5}
            value={dailyGoalMinutes}
            onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Color Theme
          </label>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`flex-1 rounded-md py-2 text-xs font-medium capitalize cursor-pointer ${
                  theme === mode
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {mode} Mode
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
