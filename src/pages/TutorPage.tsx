import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  GraduationCap,
  HelpCircle,
  MessageSquarePlus,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import type { AppPage } from '../components/DashboardLayout';
import type { LaunchContext } from './DashboardOverview';

interface StudySession {
  id: number;
  subject: string;
  topic: string;
  difficulty: string;
  language: string;
  createdAt: string;
}

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  language: string;
  level: string;
  createdAt: string;
}

interface TutorPageProps {
  launchContext?: LaunchContext | null;
  onClearLaunchContext?: () => void;
  onNavigate: (page: AppPage, ctx?: LaunchContext) => void;
}

export function TutorPage({
  launchContext,
  onClearLaunchContext,
  onNavigate,
}: TutorPageProps) {
  const { profile, getToken } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [activeSession, setActiveSession] = useState<StudySession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const [subject, setSubject] = useState('Computer Science');
  const [topicInput, setTopicInput] = useState('');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>(
    profile?.preferredLevel || 'beginner'
  );
  const [language, setLanguage] = useState<'english' | 'hindi' | 'bilingual'>(
    profile?.preferredLanguage || 'english'
  );
  const [includeCode, setIncludeCode] = useState(true);

  const [followUpInput, setFollowUpInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (launchContext?.topic || launchContext?.subject) {
      if (launchContext.subject) setSubject(launchContext.subject);
      if (launchContext.topic) setTopicInput(launchContext.topic);
      setActiveSession(null);
      setMessages([]);
      onClearLaunchContext?.();
    }
  }, [launchContext, onClearLaunchContext]);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ sessions: StudySession[] }>(
        '/api/tutor/sessions',
        token
      );
      setSessions(data.sessions || []);
    } catch (err: any) {
      setError(err.message || 'Could not load past tutor sessions.');
    } finally {
      setLoadingSessions(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openSession = async (session: StudySession) => {
    setActiveSession(session);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ messages: ChatMessage[] }>(
        `/api/tutor/sessions/${session.id}/messages`,
        token
      );
      setMessages(data.messages || []);
    } catch (err: any) {
      setError(err.message || 'Could not load conversation.');
    }
  };

  const handleExplainTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicInput.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{
        session: StudySession;
        messages: ChatMessage[];
      }>('/api/tutor/explain', token, {
        method: 'POST',
        body: JSON.stringify({
          subject,
          topic: topicInput.trim(),
          level,
          language,
          includeCode,
        }),
      });
      setActiveSession(data.session);
      setMessages(data.messages);
      setSessions((prev) => [data.session, ...prev]);
      setTopicInput('');
    } catch (err: any) {
      setError(err.message || 'Failed to generate explanation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !followUpInput.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ messages: ChatMessage[] }>(
        '/api/tutor/chat',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            sessionId: activeSession.id,
            message: followUpInput.trim(),
            level,
            language,
          }),
        }
      );
      setMessages((prev) => [...prev, ...data.messages]);
      setFollowUpInput('');
    } catch (err: any) {
      setError(err.message || 'Failed to send follow-up question.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSession = async (
    e: React.MouseEvent,
    sessionId: number
  ) => {
    e.stopPropagation();
    try {
      const token = await getToken();
      await apiFetch(`/api/tutor/sessions/${sessionId}`, token, {
        method: 'DELETE',
      });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSession?.id === sessionId) {
        setActiveSession(null);
        setMessages([]);
      }
    } catch (err: any) {
      setError(err.message || 'Could not delete session.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Sessions Sidebar */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Tutor Sessions
            </h2>
            <button
              onClick={() => {
                setActiveSession(null);
                setMessages([]);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>New Topic</span>
            </button>
          </div>

          {loadingSessions ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No tutor chats yet. Enter any topic on the right to start learning.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {sessions.map((s) => {
                const isSelected = activeSession?.id === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => openSession(s)}
                    className={`group flex items-start justify-between gap-2 rounded-lg p-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {s.topic}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {s.subject} · {s.difficulty} · {s.language}
                      </p>
                    </div>
                    <button
                      onClick={(e) => handleDeleteSession(e, s.id)}
                      aria-label="Delete session"
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Explainer / Chat Pane */}
      <div className="lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col min-h-[600px]">
          {error && (
            <div className="m-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {!activeSession ? (
            <form onSubmit={handleExplainTopic} className="p-6 space-y-6">
              <div>
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <GraduationCap className="h-5 w-5" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    AI Topic Explainer
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
                  What would you like to understand today?
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Get clear step-by-step explanations in English or Hindi, real-world analogies, and annotated code examples.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g., Computer Science, Physics, Biology"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Explanation Language
                  </label>
                  <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    {(['english', 'hindi', 'bilingual'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                          language === lang
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Topic or Question
                </label>
                <textarea
                  rows={3}
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="e.g., Explain Dynamic Programming with memoization, or What is Photosynthesis?"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Difficulty Level
                  </label>
                  <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    {(['beginner', 'intermediate', 'advanced'] as const).map(
                      (lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLevel(lvl)}
                          className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                            level === lvl
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                          }`}
                        >
                          {lvl}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCode}
                    onChange={(e) => setIncludeCode(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Include programming code examples</span>
                </label>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Quick prompts:</span>
                  {[
                    'Binary Search Tree',
                    'Newton Laws of Motion',
                    'REST API vs GraphQL',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setTopicInput(sample)}
                      className="text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={submitting || !topicInput.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{submitting ? 'Generating Explanation...' : 'Explain Topic'}</span>
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Active Session Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                    {activeSession.topic}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeSession.subject} · {activeSession.difficulty} · {activeSession.language}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      onNavigate('quiz', {
                        subject: activeSession.subject,
                        topic: activeSession.topic,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>Quiz Me</span>
                  </button>
                  <button
                    onClick={() =>
                      onNavigate('notes', {
                        subject: activeSession.subject,
                        topic: activeSession.topic,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Make PDF Notes</span>
                  </button>
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="flex-1 p-6 space-y-6 overflow-y-auto max-h-[540px]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-xl px-4 py-3 ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white text-sm'
                          : 'bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 w-full'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p>{msg.content}</p>
                      ) : (
                        <MarkdownRenderer content={msg.content} />
                      )}
                    </div>
                  </div>
                ))}
                {submitting && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    Thinking through a clear step-by-step explanation...
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Follow-up Input */}
              <form
                onSubmit={handleSendFollowUp}
                className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
              >
                <input
                  type="text"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  placeholder="Ask a follow-up question, request a simpler analogy, or ask in Hindi..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={submitting || !followUpInput.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Send</span>
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
