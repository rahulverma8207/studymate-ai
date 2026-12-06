import { ArrowRight, BookOpen, FileText, GraduationCap, Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface LandingPageProps {
  onGetStarted: () => void;
  isAuthenticated: boolean;
}

export function LandingPage({ onGetStarted, isAuthenticated }: LandingPageProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-50/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            StudyMate AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#quizzes"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              Quizzes
            </a>
            <a
              href="#pdf-chat"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              PDF Chat
            </a>
            <a
              href="#workflow"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isAuthenticated ? 'Open Workspace' : 'Start Learning'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-6 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
                Personal AI Study Assistant · English & Hindi
              </p>

              <h1
                style={{ textWrap: 'balance' }}
                className="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl leading-[1.12]"
              >
                Master complex subjects with your personal AI tutor.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                StudyMate AI breaks down difficult concepts at your exact pace—from beginner intuition to advanced code—generates adaptive practice quizzes, exports structured PDF study notes, and answers questions directly from your uploaded textbooks.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2.5 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{isAuthenticated ? 'Go to Dashboard' : 'Launch Study Workspace'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#capabilities"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Features
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[420px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
                <img
                  src="/src/assets/images/hero_studymate_workspace_1796269654036.jpg"
                  alt="Student studying in a sunlit modern library workspace with textbook and tablet"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column capability strip below hero split */}
          <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 dark:border-slate-800 dark:bg-slate-800 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-white p-5 dark:bg-slate-900">
              <p className="font-mono text-xs text-blue-600 dark:text-blue-400">01 · BILINGUAL TUTOR</p>
              <p className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                English & Hindi Clarity
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Beginner, intermediate, and advanced depth with real-world and code examples.
              </p>
            </div>
            <div className="bg-white p-5 dark:bg-slate-900">
              <p className="font-mono text-xs text-indigo-600 dark:text-indigo-400">02 · ADAPTIVE TESTING</p>
              <p className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                Automated MCQ Quizzes
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Custom difficulty, instant grading, detailed rationales, and mastery tracking.
              </p>
            </div>
            <div className="bg-white p-5 dark:bg-slate-900">
              <p className="font-mono text-xs text-blue-600 dark:text-blue-400">03 · PORTABLE NOTES</p>
              <p className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                One-Click PDF Export
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Definitions, key points, and examples compiled into clean A4 PDF sheets.
              </p>
            </div>
            <div className="bg-white p-5 dark:bg-slate-900">
              <p className="font-mono text-xs text-indigo-600 dark:text-indigo-400">04 · GROUNDED RAG</p>
              <p className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                Chat With Your PDFs
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Upload lecture slides or textbooks and ask questions with exact page citations.
              </p>
            </div>
          </div>
        </section>

        {/* Core Capabilities Section */}
        <section id="capabilities" className="border-t border-slate-200 dark:border-slate-800 py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-6 space-y-16">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Built around how students actually learn and revise
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                Every module connects directly to your study history so weak concepts surface early and revision stays focused.
              </p>
            </div>

            {/* Block 1: PDF Chat & RAG */}
            <div id="pdf-chat" className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <img
                  src="/src/assets/images/feature_pdf_synthesis_1796269653719.jpg"
                  alt="Stacked academic textbooks and research archives beside a dark glass prism"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <div className="lg:col-span-6 space-y-4">
                <p className="font-mono text-xs text-blue-600 dark:text-blue-400">
                  Retrieval-Augmented Generation
                </p>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Ask questions directly inside your uploaded course PDFs
                </h3>
                <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  Upload chapters, research papers, or lecture handouts. StudyMate AI extracts text page by page, indexes semantic vector embeddings in PostgreSQL, and answers strictly from your document with explicit page citations—never inventing facts outside the source.
                </p>
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      Page-Cited
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Every answer references exact page numbers and excerpts
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      Zero Hallucination
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Clearly reports when a fact is absent from the PDF
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Block 2: Adaptive Quiz & Notes */}
            <div id="quizzes" className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 order-2 lg:order-1 space-y-4">
                <p className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                  Active Recall & Structured Notes
                </p>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Turn any topic into practice exams and printable revision sheets
                </h3>
                <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  Choose subject, topic, difficulty (Easy, Medium, or Hard), and question count to generate rigorous 4-option MCQs. Upon submission, review full rationales for every question while your dashboard automatically updates topic mastery and flags weak areas.
                </p>
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      3–15 Questions
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Instant scoring with step-by-step explanations
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      A4 PDF Notes
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Short or detailed guides with definitions and code
                    </p>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-6 order-1 lg:order-2 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <img
                  src="/src/assets/images/feature_adaptive_quiz_1796269654394.jpg"
                  alt="Geometric frosted acrylic blocks and indigo study index cards on a clean studio desk"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Summary */}
        <section id="workflow" className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                  From first question to exam mastery
                </h2>
                <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-300">
                  Sign in with Google to persist all tutor chats, quiz analytics, study notes, and uploaded PDFs in your personal PostgreSQL workspace.
                </p>
              </div>
              <button
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{isAuthenticated ? 'Enter Dashboard' : 'Sign In & Start Studying'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-6 dark:border-slate-800">
                <GraduationCap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  1. Learn in Simple Language
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Pick English, Hindi, or Bilingual mode and ask follow-up questions in conversation until every detail clicks.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-6 dark:border-slate-800">
                <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  2. Condense & Export PDFs
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Generate short or detailed notes from any topic or pasted syllabus text and download clean A4 PDF sheets.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-6 dark:border-slate-800">
                <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  3. Test & Close Weak Gaps
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Track quiz percentages over time, pinpoint weak subjects, and follow personalized next-topic recommendations.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            StudyMate AI · Personal AI Learning Platform
          </p>
          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
