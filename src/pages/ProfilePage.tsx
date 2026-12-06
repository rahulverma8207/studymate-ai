import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth, UserProfile } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';

export function ProfilePage() {
  const { profile, getToken, setProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [targetExam, setTargetExam] = useState(profile?.targetExam || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setTargetExam(profile.targetExam || '');
      setBio(profile.bio || '');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile', token, {
        method: 'PUT',
        body: JSON.stringify({
          displayName,
          targetExam,
          bio,
        }),
      });
      setProfile(data.user);
      setMessage('Student profile updated successfully.');
    } catch (err: any) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const avatarSrc =
    profile?.photoUrl || '/src/assets/images/avatar_student_default_1796269654855.jpg';

  return (
    <div className="max-w-2xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 flex items-center gap-5">
        <img
          src={avatarSrc}
          alt={profile?.displayName || 'Student'}
          referrerPolicy="no-referrer"
          className="h-16 w-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
        />
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {profile?.displayName || 'Student'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{profile?.email}</p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500 tabular-nums">
            Member since{' '}
            {profile?.createdAt
              ? new Date(profile.createdAt).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })
              : 'Today'}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Academic Profile
        </h3>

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
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Full Name
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Target Exam or Learning Goal
          </label>
          <input
            type="text"
            value={targetExam}
            onChange={(e) => setTargetExam(e.target.value)}
            placeholder="e.g., B.Tech Computer Science Finals, GATE, JEE, GRE"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Study Bio & Focus Subjects
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share your favorite subjects or areas you want to strengthen..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
