import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { QuizTrendChart, StudyActivityChart } from '../components/Charts';
import type { AppPage } from '../components/DashboardLayout';

export interface LaunchContext {
  subject?: string;
  topic?: string;
}

interface DashboardData {
  stats: {
    totalSessions: number;
    totalMinutes: number;
    topicsCompleted: number;
    avgQuizScore: number;
    totalNotes: number;
    totalPdfs: number;
    totalQuizzes: number;
  };
  weakTopics: Array<{
    id: number;
    subject: string;
    topic: string;
    masteryScore: number;
    status: string;
    sessionsCount: number;
  }>;
  dailyChart: Array<{
    date: string;
    label: string;
    minutes: number;
    sessions: number;
  }>;
  recentActivities: Array<{
    id: string;
    type: string;
    title: string;
    subject: string;
    detail: string;
    timestamp: string;
  }>;
  recommendations: Array<{
    subject: string;
    topic: string;
    reason: string;
    actionMode: 'tutor' | 'quiz' | 'notes';
  }>;
  quizTrend: Array<{
    label: string;
    percentage: number;
    date: string;
  }>;
}

interface DashboardOverviewProps {
  onNavigate: (page: AppPage, ctx?: LaunchContext) => void;
}

export function DashboardOverview({ onNavigate }: DashboardOverviewProps) {
  const { profile, getToken } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshingRecs, setRefreshingRecs] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const payload = await apiFetch<DashboardData>('/api/dashboard', token);
      setData(payload);
    } catch (err: any) {
      setError(err.message || 'Could not load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefreshRecommendations = async () => {
    setRefreshingRecs(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ recommendations: DashboardData['recommendations'] }>(
        '/api/dashboard/recommendations',
        token,
        { method: 'POST' }
      );
      if (res.recommendations?.length) {
        setData((prev) =>
          prev ? { ...prev, recommendations: res.recommendations } : prev
        );
      }
    } catch (err: any) {
      setError(err.message || 'Could not refresh study recommendations.');
    } finally {
      setRefreshingRecs(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-64 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 animate-pulse" />
          <div className="h-64 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 animate-pulse" />
        </div>
      </div>
    );
  }

  const stats = data?.stats ?? {
    totalSessions: 0,
    totalMinutes: 0,
    topicsCompleted: 0,
    avgQuizScore: 0,
    totalNotes: 0,
    totalPdfs: 0,
    totalQuizzes: 0,
  };

  return (
    <div className="space-y-8">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Welcome back, {profile?.displayName || 'Student'}
            {profile?.targetExam ? ` · Goal: ${profile.targetExam}` : ''}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Your Learning Overview
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('tutor')}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <GraduationCap className="h-4 w-4" />
            <span>Ask AI Tutor</span>
          </button>
          <button
            onClick={() => onNavigate('quiz')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="h-4 w-4" />
            <span>New Quiz</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {/* 4 Key KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Study Sessions</span>
            <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats.totalSessions}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.totalNotes} notes · {stats.totalPdfs} PDFs indexed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Topics Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats.topicsCompleted}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Mastery score 75% or higher
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Average Quiz Score</span>
            <HelpCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats.avgQuizScore}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Across {stats.totalQuizzes} completed quizzes
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Study Time</span>
            <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {stats.totalMinutes} min
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Daily target: {profile?.dailyGoalMinutes ?? 45} min
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                7-Day Study Activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily minutes spent across tutor, notes, quizzes, and PDFs
              </p>
            </div>
          </div>
          <StudyActivityChart data={data?.dailyChart ?? []} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Quiz Performance Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Percentage scores from your recent assessments
              </p>
            </div>
          </div>
          <QuizTrendChart data={data?.quizTrend ?? []} />
        </div>
      </div>

      {/* Recommendations & Weak Topics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Personalized Study Recommendations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Next topics tailored to your mastery progress
              </p>
            </div>
            <button
              onClick={handleRefreshRecommendations}
              disabled={refreshingRecs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingRecs ? 'animate-spin' : ''}`} />
              <span>{refreshingRecs ? 'Updating...' : 'Refresh AI Plan'}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(data?.recommendations ?? []).map((rec, idx) => (
              <div
                key={idx}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {rec.subject}
                  </p>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {rec.topic}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {rec.reason}
                  </p>
                </div>
                <button
                  onClick={() =>
                    onNavigate(rec.actionMode, {
                      subject: rec.subject,
                      topic: rec.topic,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-blue-600 transition-colors shrink-0 cursor-pointer self-start sm:self-center whitespace-nowrap"
                >
                  <span>
                    {rec.actionMode === 'quiz'
                      ? 'Take Quiz'
                      : rec.actionMode === 'notes'
                      ? 'Create Notes'
                      : 'Study Topic'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Weak Topics & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Topics Needing Review
              </h3>
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>

            {data?.weakTopics && data.weakTopics.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.weakTopics.map((wt) => (
                  <div
                    key={wt.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {wt.topic}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {wt.subject} · Mastery {wt.masteryScore}%
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        onNavigate('tutor', { subject: wt.subject, topic: wt.topic })
                      }
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 shrink-0 cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No weak topics flagged yet. Take quizzes or explore new subjects to identify focus areas.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
              Recent Activity
            </h3>
            {data?.recentActivities && data.recentActivities.length > 0 ? (
              <div className="space-y-3.5">
                {data.recentActivities.slice(0, 5).map((act) => (
                  <div key={act.id} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {act.subject} · {act.detail}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                      {new Date(act.timestamp).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                <FileText className="h-4 w-4 shrink-0" />
                <span>Your completed lessons, notes, and quizzes will appear here.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
