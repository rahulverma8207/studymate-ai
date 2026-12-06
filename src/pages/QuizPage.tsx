import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  History,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import type { LaunchContext } from './DashboardOverview';

interface QuizMeta {
  id: number;
  subject: string;
  topic: string;
  difficulty: string;
  questionCount: number;
  createdAt: string;
}

interface QuizQuestionClient {
  id: number;
  quizId: number;
  questionText: string;
  options: string[];
  orderIndex: number;
}

interface GradedItem {
  questionId: number;
  questionText: string;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

interface QuizHistoryItem extends QuizMeta {
  latestResult: {
    id: number;
    score: number;
    totalQuestions: number;
    percentage: number;
    completedAt: string;
  } | null;
}

interface QuizPageProps {
  launchContext?: LaunchContext | null;
  onClearLaunchContext?: () => void;
}

export function QuizPage({ launchContext, onClearLaunchContext }: QuizPageProps) {
  const { profile, getToken } = useAuth();
  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [language, setLanguage] = useState<'english' | 'hindi' | 'bilingual'>(
    profile?.preferredLanguage || 'english'
  );

  const [activeQuiz, setActiveQuiz] = useState<QuizMeta | null>(null);
  const [questions, setQuestions] = useState<QuizQuestionClient[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [gradedResult, setGradedResult] = useState<{
    score: number;
    totalQuestions: number;
    percentage: number;
    breakdown: GradedItem[];
  } | null>(null);

  const [history, setHistory] = useState<QuizHistoryItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (launchContext?.topic || launchContext?.subject) {
      if (launchContext.subject) setSubject(launchContext.subject);
      if (launchContext.topic) setTopic(launchContext.topic);
      setActiveQuiz(null);
      setGradedResult(null);
      onClearLaunchContext?.();
    }
  }, [launchContext, onClearLaunchContext]);

  const loadHistory = useCallback(async () => {
    try {
      const token = await getToken();
      const data = await apiFetch<{ history: QuizHistoryItem[] }>(
        '/api/quiz/history',
        token
      );
      setHistory(data.history || []);
    } catch (err) {
      console.error(err);
    }
  }, [getToken]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    setError(null);
    setGradedResult(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{
        quiz: QuizMeta;
        questions: QuizQuestionClient[];
      }>('/api/quiz/generate', token, {
        method: 'POST',
        body: JSON.stringify({
          subject,
          topic: topic.trim(),
          difficulty,
          questionCount,
          language,
        }),
      });
      setActiveQuiz(data.quiz);
      setQuestions(data.questions);
      setSelectedAnswers(new Array(data.questions.length).fill(-1));
      loadHistory();
    } catch (err: any) {
      setError(err.message || 'Failed to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectOption = (qIndex: number, optIndex: number) => {
    setSelectedAnswers((prev) => {
      const next = [...prev];
      next[qIndex] = optIndex;
      return next;
    });
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    if (selectedAnswers.some((a) => a === -1)) {
      setError('Please answer every question before submitting your quiz.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{
        result: { score: number; totalQuestions: number; percentage: number };
        breakdown: GradedItem[];
      }>(`/api/quiz/${activeQuiz.id}/submit`, token, {
        method: 'POST',
        body: JSON.stringify({ answers: selectedAnswers }),
      });
      setGradedResult({
        score: data.result.score,
        totalQuestions: data.result.totalQuestions,
        percentage: data.result.percentage,
        breakdown: data.breakdown,
      });
      loadHistory();
    } catch (err: any) {
      setError(err.message || 'Could not submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadPastQuiz = async (quizId: number) => {
    setError(null);
    setGradedResult(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{
        quiz: QuizMeta;
        questions: QuizQuestionClient[];
      }>(`/api/quiz/${quizId}`, token);
      setActiveQuiz(data.quiz);
      setQuestions(data.questions);
      setSelectedAnswers(new Array(data.questions.length).fill(-1));
    } catch (err: any) {
      setError(err.message || 'Could not load saved quiz.');
    }
  };

  const answeredCount = selectedAnswers.filter((a) => a !== -1).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Config & History */}
      <div className="lg:col-span-4 space-y-6">
        <form
          onSubmit={handleGenerateQuiz}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <HelpCircle className="h-4 w-4" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Generate New Quiz
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Topic
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Binary Trees, Cell Mitosis"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Difficulty
            </label>
            <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficulty(diff)}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    difficulty === diff
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Questions
              </label>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {[3, 5, 8, 10, 15].map((n) => (
                  <option key={n} value={n}>
                    {n} MCQs
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="english">English</option>
                <option value="hindi">Hindi</option>
                <option value="bilingual">Bilingual</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={generating || !topic.trim()}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {generating ? 'Generating Quiz...' : 'Create Quiz'}
          </button>
        </form>

        {/* Past Quiz History */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-3">
            <History className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Quiz History
            </h3>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your generated quizzes and scores will appear here.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {history.map((h) => (
                <div
                  key={h.id}
                  onClick={() => handleLoadPastQuiz(h.id)}
                  className="py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1 rounded"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {h.topic}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {h.subject} · {h.difficulty} · {h.questionCount} Qs
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                    {h.latestResult ? `${h.latestResult.percentage}%` : 'Retake'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Quiz Canvas */}
      <div className="lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 min-h-[540px]">
          {error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {!activeQuiz ? (
            <div className="h-full flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto">
              <HelpCircle className="h-10 w-10 text-indigo-600 dark:text-indigo-400 mb-3" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Ready to test your understanding?
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Enter any subject and topic on the left to generate an interactive MCQ quiz with instant scoring and detailed explanations.
              </p>
            </div>
          ) : gradedResult ? (
            <div className="space-y-6">
              {/* Score Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {activeQuiz.subject} · {activeQuiz.difficulty}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {activeQuiz.topic} — Results
                  </h2>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {gradedResult.score} / {gradedResult.totalQuestions}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {gradedResult.percentage}% Accuracy
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setGradedResult(null);
                      setSelectedAnswers(new Array(questions.length).fill(-1));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retake</span>
                  </button>
                </div>
              </div>

              {/* Graded Questions Breakdown */}
              <div className="space-y-6">
                {gradedResult.breakdown.map((item, idx) => (
                  <div
                    key={item.questionId}
                    className="rounded-xl border border-slate-200 p-5 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-slate-900 dark:text-white text-sm">
                        <span className="font-mono text-slate-400 mr-2">
                          Q{idx + 1}.
                        </span>
                        {item.questionText}
                      </p>
                      {item.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="h-4 w-4" />
                          Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 shrink-0">
                          <XCircle className="h-4 w-4" />
                          Incorrect
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {item.options.map((opt, optIdx) => {
                        const isRight = optIdx === item.correctIndex;
                        const isChosen = optIdx === item.selectedIndex;
                        let style =
                          'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300';
                        if (isRight) {
                          style =
                            'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200';
                        } else if (isChosen && !isRight) {
                          style =
                            'border-red-400 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200';
                        }
                        return (
                          <div
                            key={optIdx}
                            className={`rounded-lg border px-3 py-2 text-xs ${style}`}
                          >
                            <span className="font-mono font-semibold mr-2">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            {opt}
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 pt-1">
                      <strong className="text-slate-800 dark:text-slate-200">
                        Explanation:
                      </strong>{' '}
                      {item.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {activeQuiz.subject} · {activeQuiz.difficulty}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {activeQuiz.topic}
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {answeredCount} / {questions.length} answered
                </span>
              </div>

              <div className="space-y-6">
                {questions.map((q, qIdx) => (
                  <div key={q.id} className="space-y-3">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      <span className="font-mono text-blue-600 dark:text-blue-400 mr-2">
                        {qIdx + 1}.
                      </span>
                      {q.questionText}
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const chosen = selectedAnswers[qIdx] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleSelectOption(qIdx, optIdx)}
                            className={`text-left rounded-lg border px-4 py-3 text-sm transition-colors cursor-pointer ${
                              chosen
                                ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-900'
                            }`}
                          >
                            <span className="font-mono text-xs font-semibold mr-2">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Grading Quiz...' : 'Submit Answers'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
