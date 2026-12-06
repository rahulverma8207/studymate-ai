import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { SubjectMasteryBars } from '../components/Charts';
import type { AppPage } from '../components/DashboardLayout';
import type { LaunchContext } from './DashboardOverview';

interface ProgressRow {
  id: number;
  subject: string;
  topic: string;
  masteryScore: number;
  status: 'completed' | 'in_progress' | 'needs_review';
  sessionsCount: number;
  lastStudiedAt: string;
}

interface ProgressResponse {
  progress: ProgressRow[];
  subjectBreakdown: Array<{
    subject: string;
    averageMastery: number;
    topicsCount: number;
  }>;
}

interface ProgressPageProps {
  onNavigate: (page: AppPage, ctx?: LaunchContext) => void;
}

export function ProgressPage({ onNavigate }: ProgressPageProps) {
  const { getToken } = useAuth();
  const [rows, setRows] = useState<ProgressRow[]>([]);
  const [subjects, setSubjects] = useState<ProgressResponse['subjectBreakdown']>([]);
  const [filter, setFilter] = useState<'all' | 'completed' | 'in_progress' | 'needs_review'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<ProgressResponse>('/api/dashboard', token);
      setRows(data.progress || []);
      setSubjects(data.subjectBreakdown || []);
    } catch (err: any) {
      setError(err.message || 'Could not load learning progress.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const filtered = rows.filter((r) => {
    const matchesStatus = filter === 'all' || r.status === filter;
    const q = search.toLowerCase();
    const matchesSearch =
      r.topic.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const statusLabel = (status: ProgressRow['status']) => {
    if (status === 'completed') return 'Completed';
    if (status === 'needs_review') return 'Needs Review';
    return 'In Progress';
  };

  const statusTextColor = (status: ProgressRow['status']) => {
    if (status === 'completed') return 'text-emerald-600 dark:text-emerald-400';
    if (status === 'needs_review') return 'text-amber-600 dark:text-amber-400';
    return 'text-blue-600 dark:text-blue-400';
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Subject Mastery Breakdown */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
          Subject Mastery Overview
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Aggregated mastery score across all studied topics and quiz results
        </p>
        {loading ? (
          <div className="h-32 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : (
          <SubjectMasteryBars data={subjects} />
        )}
      </div>

      {/* Topic Progress Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Topic-Level Mastery Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly into a tutor session or quiz for any topic
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search topics..."
                className="rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  ['all', 'All'],
                  ['completed', 'Completed'],
                  ['in_progress', 'In Progress'],
                  ['needs_review', 'Review'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setFilter(val)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === val
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="h-40 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No topic progress records found for this filter.
            </p>
            <button
              onClick={() => onNavigate('tutor')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <span>Start First Topic</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4">Topic</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Mastery</th>
                  <th className="py-3 px-4 text-right">Sessions</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                      {row.topic}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {row.subject}
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium ${statusTextColor(row.status)}`}>
                      {statusLabel(row.status)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                      {row.masteryScore}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {row.sessionsCount}
                    </td>
                    <td className="py-3 pl-4 text-right whitespace-nowrap">
                      <button
                        onClick={() =>
                          onNavigate('quiz', { subject: row.subject, topic: row.topic })
                        }
                        className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer mr-3"
                      >
                        Quiz
                      </button>
                      <button
                        onClick={() =>
                          onNavigate('tutor', { subject: row.subject, topic: row.topic })
                        }
                        className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                      >
                        Tutor
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
