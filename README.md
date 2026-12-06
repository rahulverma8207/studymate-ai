# StudyMate AI – Your Personal AI Tutor

StudyMate AI is a full-stack AI-powered learning platform built with React, TypeScript, Tailwind CSS, Express, Drizzle ORM, Cloud SQL (PostgreSQL), Firebase Authentication, and the `@google/genai` SDK.

## Architecture & Folder Structure

```text
├── server.ts                    # Express server + Vite dev middleware / production static serving
├── src/
│   ├── db/
│   │   ├── schema.ts            # Drizzle PostgreSQL schema (10 relational tables + vector chunks)
│   │   ├── drizzle.config.ts    # Drizzle Kit migration config
│   │   ├── index.ts             # pg.Pool connection pooling
│   │   └── users.ts             # Firebase UID upsert & profile helpers
│   ├── lib/
│   │   ├── firebase.ts          # Client Firebase Auth SDK
│   │   ├── firebase-admin.ts    # Server Firebase Admin token verification
│   │   ├── gemini.ts            # Shared @google/genai client & tutor system instruction
│   │   ├── pdf.ts               # Page-aware PDF text extraction, chunking & cosine RAG
│   │   ├── pdf-generator.ts     # PDFKit A4 study notes exporter
│   │   └── progress.ts          # Study session & topic mastery updater
│   ├── middleware/
│   │   └── auth.ts              # Bearer token verification & user sync middleware
│   ├── routes/
│   │   ├── auth.ts              # /api/auth/me, /api/auth/profile
│   │   ├── tutor.ts             # /api/tutor/explain, /api/tutor/chat, /api/tutor/sessions
│   │   ├── quiz.ts              # /api/quiz/generate, /api/quiz/:id/submit, /api/quiz/history
│   │   ├── notes.ts             # /api/notes/generate, /api/notes/:id/pdf
│   │   ├── pdf.ts               # /api/pdf/upload, /api/pdf/:id/ask (RAG with page citations)
│   │   └── dashboard.ts         # /api/dashboard, /api/dashboard/recommendations
│   ├── contexts/                # AuthContext & ThemeContext (Light / Dark)
│   ├── components/              # DashboardLayout, Charts, MarkdownRenderer
│   └── pages/                   # Landing, Auth, Dashboard, Tutor, Quiz, Notes, PDF Chat, Progress, Profile, Settings
```

## Database Schema (PostgreSQL)

- `users`: Student account profile, language, level, daily study goal, theme preference.
- `study_sessions`: Tracks every learning session across `tutor`, `quiz`, `notes`, and `pdf_chat`.
- `chat_history`: Stores AI Tutor and PDF Chat conversations with optional JSON `citations`.
- `quizzes`, `quiz_questions`, `quiz_results`: Stores generated 4-option MCQs, explanations, and graded scores.
- `study_notes`: Stores structured summaries, definitions, key points, and examples.
- `uploaded_documents` & `document_chunks`: Stores uploaded PDF metadata, page-indexed text chunks, and `gemini-embedding-2` vector arrays.
- `learning_progress`: Tracks per-subject and per-topic mastery percentages and review flags.

## API Endpoints

All `/api/*` endpoints (except `/api/health`) require `Authorization: Bearer <Firebase_ID_Token>`.

- `GET /api/auth/me` · `PUT /api/auth/profile`
- `POST /api/tutor/explain` · `POST /api/tutor/chat` · `GET /api/tutor/sessions` · `GET /api/tutor/sessions/:sessionId/messages` · `DELETE /api/tutor/sessions/:sessionId`
- `POST /api/quiz/generate` · `POST /api/quiz/:id/submit` · `GET /api/quiz/history` · `GET /api/quiz/:id`
- `POST /api/notes/generate` · `GET /api/notes` · `GET /api/notes/:id/pdf` · `DELETE /api/notes/:id`
- `POST /api/pdf/upload` · `GET /api/pdf` · `GET /api/pdf/:id/messages` · `POST /api/pdf/:id/ask` · `DELETE /api/pdf/:id`
- `GET /api/dashboard` · `POST /api/dashboard/recommendations`

## Environment Variables

Configure the following environment variables in your runtime / Secrets panel:
- `GEMINI_API_KEY`: Gemini API key (server-side only).
- `APP_URL`: Hosted application URL.
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`: Cloud SQL PostgreSQL runtime credentials.
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: Cloud SQL admin credentials for Drizzle Kit schema updates.

## Setup & Deployment

1. Install dependencies: `npm install`
2. Start in development mode: `npm run dev` (serves Express + Vite on port `3000`)
3. Build frontend for production: `npm run build`
4. Start production server: `npm start`
