import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch, downloadAuthorizedPdf } from '../lib/api';
import type { LaunchContext } from './DashboardOverview';

interface StudyNote {
  id: number;
  subject: string;
  topic: string;
  format: string;
  language: string;
  summary: string;
  definitions: Array<{ term: string; definition: string }>;
  keyPoints: string[];
  examples: Array<{ title: string; content: string; code?: string }>;
  fullMarkdown: string;
  createdAt: string;
}

interface NotesPageProps {
  launchContext?: LaunchContext | null;
  onClearLaunchContext?: () => void;
}

export function NotesPage({ launchContext, onClearLaunchContext }: NotesPageProps) {
  const { profile, getToken } = useAuth();
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [selectedNote, setSelectedNote] = useState<StudyNote | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<'short' | 'detailed'>('detailed');
  const [language, setLanguage] = useState<'english' | 'hindi' | 'bilingual'>(
    profile?.preferredLanguage || 'english'
  );
  const [sourceContent, setSourceContent] = useState('');

  const [generating, setGenerating] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (launchContext?.topic || launchContext?.subject) {
      if (launchContext.subject) setSubject(launchContext.subject);
      if (launchContext.topic) setTopic(launchContext.topic);
      onClearLaunchContext?.();
    }
  }, [launchContext, onClearLaunchContext]);

  const loadNotes = useCallback(async () => {
    try {
      const token = await getToken();
      const data = await apiFetch<{ notes: StudyNote[] }>('/api/notes', token);
      setNotes(data.notes || []);
      if (data.notes?.length) {
        setSelectedNote((prev) => prev ?? data.notes[0]);
      }
    } catch (err: any) {
      setError(err.message || 'Could not load saved notes.');
    }
  }, [getToken]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleGenerateNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ note: StudyNote }>('/api/notes/generate', token, {
        method: 'POST',
        body: JSON.stringify({
          subject,
          topic: topic.trim(),
          format,
          language,
          sourceContent: sourceContent.trim(),
        }),
      });
      setNotes((prev) => [data.note, ...prev]);
      setSelectedNote(data.note);
      setTopic('');
      setSourceContent('');
      setSuccessMsg('Structured study notes generated and saved.');
    } catch (err: any) {
      setError(err.message || 'Failed to generate notes.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async (note: StudyNote) => {
    setDownloadingId(note.id);
    setError(null);
    try {
      const token = await getToken();
      const safeName =
        note.topic
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || 'studymate-notes';
      await downloadAuthorizedPdf(`/api/notes/${note.id}/pdf`, token, `${safeName}.pdf`);
    } catch (err: any) {
      setError(err.message || 'Failed to download PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      const token = await getToken();
      await apiFetch(`/api/notes/${noteId}`, token, { method: 'DELETE' });
      const remaining = notes.filter((n) => n.id !== noteId);
      setNotes(remaining);
      if (selectedNote?.id === noteId) {
        setSelectedNote(remaining[0] ?? null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to delete note.');
    }
  };

  const filteredNotes = notes.filter((n) => {
    const q = searchQuery.toLowerCase();
    return (
      n.topic.toLowerCase().includes(q) || n.subject.toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Generator & Saved List */}
      <div className="lg:col-span-4 space-y-6">
        <form
          onSubmit={handleGenerateNotes}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
            <FileText className="h-4 w-4" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Create Study Notes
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Topic Title
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Operating System Deadlocks"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Format
              </label>
              <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['short', 'detailed'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize cursor-pointer ${
                      format === fmt
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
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

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Long Content to Summarize (Optional)
            </label>
            <textarea
              rows={3}
              value={sourceContent}
              onChange={(e) => setSourceContent(e.target.value)}
              placeholder="Paste lecture notes or textbook paragraphs to condense..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={generating || !topic.trim()}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {generating ? 'Generating Notes...' : 'Generate Notes'}
          </button>
        </form>

        {/* Saved Notes Library */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter notes by subject or topic..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {filteredNotes.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No saved notes match your filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {filteredNotes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => setSelectedNote(n)}
                  className={`py-2.5 px-2 rounded-lg cursor-pointer transition-colors ${
                    selectedNote?.id === n.id
                      ? 'bg-blue-50 dark:bg-blue-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {n.topic}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {n.subject} · {n.format} · {n.language}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Structured Note Reader */}
      <div className="lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 min-h-[580px]">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          {!selectedNote ? (
            <div className="py-24 text-center max-w-md mx-auto">
              <FileText className="h-10 w-10 text-blue-600 dark:text-blue-400 mx-auto mb-3" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Structured Notes & PDF Export
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Generate short revision sheets or detailed topic guides complete with highlighted definitions, key points, and downloadable PDFs.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {selectedNote.subject} · {selectedNote.format} · {selectedNote.language}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                    {selectedNote.topic}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownloadPdf(selectedNote)}
                    disabled={downloadingId === selectedNote.id}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {downloadingId === selectedNote.id ? 'Preparing PDF...' : 'Download PDF'}
                    </span>
                  </button>
                  <button
                    onClick={() => handleDeleteNote(selectedNote.id)}
                    aria-label="Delete note"
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Summary */}
              <section className="space-y-2">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Summary
                </h3>
                <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                  {selectedNote.summary}
                </p>
              </section>

              {/* Important Definitions */}
              {selectedNote.definitions?.length > 0 && (
                <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Important Definitions
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {selectedNote.definitions.map((def, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <p className="font-display text-sm font-semibold text-blue-700 dark:text-blue-400">
                          {def.term}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {def.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Key Points */}
              {selectedNote.keyPoints?.length > 0 && (
                <section className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Key Takeaways
                  </h3>
                  <ul className="space-y-2 list-disc pl-5 text-sm text-slate-800 dark:text-slate-200">
                    {selectedNote.keyPoints.map((pt, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {pt}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Examples */}
              {selectedNote.examples?.length > 0 && (
                <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Practical Examples
                  </h3>
                  <div className="space-y-4">
                    {selectedNote.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 p-4 dark:border-slate-800 space-y-2"
                      >
                        <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                          {ex.title}
                        </p>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {ex.content}
                        </p>
                        {ex.code && (
                          <pre className="rounded-lg bg-slate-900 p-3.5 text-xs font-mono text-slate-100 overflow-x-auto">
                            <code>{ex.code}</code>
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
