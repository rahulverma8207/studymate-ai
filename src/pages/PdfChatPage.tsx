import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileSearch,
  FileUp,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { MarkdownRenderer } from '../components/MarkdownRenderer';

interface UploadedDoc {
  id: number;
  fileName: string;
  subject: string;
  pageCount: number;
  fileSizeBytes: number;
  chunkCount: number;
  createdAt: string;
}

interface Citation {
  pageNumber: number;
  excerpt: string;
}

interface PdfMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[] | null;
  createdAt: string;
}

export function PdfChatPage() {
  const { profile, getToken } = useAuth();
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<UploadedDoc | null>(null);
  const [messages, setMessages] = useState<PdfMessage[]>([]);

  const [subject, setSubject] = useState('Lecture Notes');
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState('');
  const [language, setLanguage] = useState<'english' | 'hindi' | 'bilingual'>(
    profile?.preferredLanguage || 'english'
  );
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadDocuments = useCallback(async () => {
    try {
      const token = await getToken();
      const data = await apiFetch<{ documents: UploadedDoc[] }>('/api/pdf', token);
      setDocuments(data.documents || []);
    } catch (err: any) {
      setError(err.message || 'Could not load uploaded PDFs.');
    }
  }, [getToken]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openDocument = async (doc: UploadedDoc) => {
    setSelectedDoc(doc);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ messages: PdfMessage[] }>(
        `/api/pdf/${doc.id}/messages`,
        token
      );
      setMessages(data.messages || []);
    } catch (err: any) {
      setError(err.message || 'Could not load PDF chat messages.');
    }
  };

  const handleFileSelected = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid .pdf file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('PDF exceeds the 10 MB maximum file size.');
      return;
    }

    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const formData = new FormData();
      formData.append('file', file);
      formData.append('subject', subject.trim() || 'Study Material');

      const data = await apiFetch<{ document: UploadedDoc }>('/api/pdf/upload', token, {
        method: 'POST',
        body: formData,
      });

      setDocuments((prev) => [data.document, ...prev]);
      setSelectedDoc(data.document);
      setMessages([]);
      setSuccessMsg(
        `Indexed "${data.document.fileName}" (${data.document.pageCount} pages, ${data.document.chunkCount} semantic chunks).`
      );
    } catch (err: any) {
      setError(err.message || 'Failed to upload and index PDF.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !question.trim()) return;
    setAsking(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await apiFetch<{ messages: PdfMessage[] }>(
        `/api/pdf/${selectedDoc.id}/ask`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            question: question.trim(),
            language,
          }),
        }
      );
      setMessages((prev) => [...prev, ...data.messages]);
      setQuestion('');
    } catch (err: any) {
      setError(err.message || 'Failed to answer from PDF.');
    } finally {
      setAsking(false);
    }
  };

  const handleDeleteDoc = async (e: React.MouseEvent, docId: number) => {
    e.stopPropagation();
    try {
      const token = await getToken();
      await apiFetch(`/api/pdf/${docId}`, token, { method: 'DELETE' });
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      if (selectedDoc?.id === docId) {
        setSelectedDoc(null);
        setMessages([]);
      }
    } catch (err: any) {
      setError(err.message || 'Could not delete document.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Upload & Document List */}
      <div className="lg:col-span-4 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <FileUp className="h-4 w-4" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Upload Study PDF
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subject Label
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Operating Systems, Biology"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileSelected(f);
            }}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-lg border border-dashed border-blue-400 bg-blue-50/60 px-4 py-6 text-center hover:bg-blue-50 disabled:opacity-60 dark:border-blue-700 dark:bg-blue-950/20 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
          >
            <FileUp className="h-6 w-6 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {uploading ? 'Extracting & Embedding PDF...' : 'Choose a PDF File'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Text-based PDFs up to 10 MB
            </p>
          </button>
        </div>

        {/* Uploaded Documents */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Your Indexed PDFs
          </h3>

          {documents.length === 0 ? (
            <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
              Upload a textbook chapter or lecture PDF to start asking page-cited questions.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {documents.map((doc) => {
                const isSelected = selectedDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => openDocument(doc)}
                    className={`group py-3 px-2 rounded-lg flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {doc.fileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {doc.subject} · {doc.pageCount} pages · {doc.chunkCount} chunks
                      </p>
                    </div>
                    <button
                      onClick={(e) => handleDeleteDoc(e, doc.id)}
                      aria-label="Delete document"
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-opacity cursor-pointer"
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

      {/* Right: RAG Chat Workspace */}
      <div className="lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col min-h-[600px]">
          {error && (
            <div className="m-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="m-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          {!selectedDoc ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center max-w-md mx-auto">
              <FileSearch className="h-10 w-10 text-indigo-600 dark:text-indigo-400 mb-3" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Grounded Q&A With Page Citations
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Select an indexed PDF from the left or upload a new document. Answers are grounded strictly in the uploaded text and include exact page references.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                    {selectedDoc.fileName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedDoc.subject} · {selectedDoc.pageCount} pages indexed
                  </p>
                </div>

                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as any)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="english">English</option>
                  <option value="hindi">Hindi</option>
                  <option value="bilingual">Bilingual</option>
                </select>
              </div>

              <div className="flex-1 p-6 space-y-6 overflow-y-auto max-h-[520px]">
                {messages.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    Ask any question about <strong>{selectedDoc.fileName}</strong> below.
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${
                        msg.role === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[92%] rounded-xl px-4 py-3 ${
                          msg.role === 'user'
                            ? 'bg-blue-600 text-white text-sm'
                            : 'bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 w-full space-y-3'
                        }`}
                      >
                        {msg.role === 'user' ? (
                          <p>{msg.content}</p>
                        ) : (
                          <>
                            <MarkdownRenderer content={msg.content} />
                            {msg.citations && msg.citations.length > 0 && (
                              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                                <p className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                                  Retrieved Page References
                                </p>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {msg.citations.map((cit, idx) => (
                                    <div
                                      key={idx}
                                      className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                                    >
                                      <p className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                                        Page {cit.pageNumber}
                                      </p>
                                      <p className="mt-1 text-slate-600 dark:text-slate-400 line-clamp-3">
                                        {cit.excerpt}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
                {asking && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    Searching document chunks and verifying page references...
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleAskQuestion}
                className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask a question grounded in this PDF..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Ask PDF</span>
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
