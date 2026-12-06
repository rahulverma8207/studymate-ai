import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface Citation {
  pageNumber: number;
  excerpt: string;
}

export interface NoteDefinition {
  term: string;
  definition: string;
}

export interface NoteExample {
  title: string;
  content: string;
  code?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  preferredLanguage: text('preferred_language').notNull().default('english'),
  preferredLevel: text('preferred_level').notNull().default('beginner'),
  dailyGoalMinutes: integer('daily_goal_minutes').notNull().default(45),
  themePreference: text('theme_preference').notNull().default('light'),
  targetExam: text('target_exam'),
  bio: text('bio'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studySessions = pgTable('study_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  mode: text('mode').notNull(), // 'tutor' | 'quiz' | 'notes' | 'pdf_chat'
  difficulty: text('difficulty').notNull().default('beginner'),
  language: text('language').notNull().default('english'),
  durationMinutes: integer('duration_minutes').notNull().default(15),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const uploadedDocuments = pgTable('uploaded_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  subject: text('subject').notNull().default('General'),
  pageCount: integer('page_count').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  chunkCount: integer('chunk_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documentChunks = pgTable('document_chunks', {
  id: serial('id').primaryKey(),
  documentId: integer('document_id')
    .references(() => uploadedDocuments.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  pageNumber: integer('page_number').notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  content: text('content').notNull(),
  embedding: jsonb('embedding').$type<number[]>().notNull(),
});

export const chatHistory = pgTable('chat_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sessionId: integer('session_id').references(() => studySessions.id, {
    onDelete: 'set null',
  }),
  documentId: integer('document_id').references(() => uploadedDocuments.id, {
    onDelete: 'cascade',
  }),
  topic: text('topic').notNull(),
  role: text('role').notNull(), // 'user' | 'assistant'
  content: text('content').notNull(),
  citations: jsonb('citations').$type<Citation[]>(),
  language: text('language').notNull().default('english'),
  level: text('level').notNull().default('beginner'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const quizzes = pgTable('quizzes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  difficulty: text('difficulty').notNull(), // 'easy' | 'medium' | 'hard'
  questionCount: integer('question_count').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const quizQuestions = pgTable('quiz_questions', {
  id: serial('id').primaryKey(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  questionText: text('question_text').notNull(),
  options: jsonb('options').$type<string[]>().notNull(),
  correctIndex: integer('correct_index').notNull(),
  explanation: text('explanation').notNull(),
  orderIndex: integer('order_index').notNull(),
});

export const quizResults = pgTable('quiz_results', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  score: integer('score').notNull(),
  totalQuestions: integer('total_questions').notNull(),
  percentage: integer('percentage').notNull(),
  answers: jsonb('answers').$type<number[]>().notNull(),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export const studyNotes = pgTable('study_notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  format: text('format').notNull().default('detailed'), // 'short' | 'detailed'
  language: text('language').notNull().default('english'),
  summary: text('summary').notNull(),
  definitions: jsonb('definitions').$type<NoteDefinition[]>().notNull(),
  keyPoints: jsonb('key_points').$type<string[]>().notNull(),
  examples: jsonb('examples').$type<NoteExample[]>().notNull(),
  fullMarkdown: text('full_markdown').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const learningProgress = pgTable('learning_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  topic: text('topic').notNull(),
  masteryScore: integer('mastery_score').notNull().default(0),
  status: text('status').notNull().default('in_progress'), // 'completed' | 'in_progress' | 'needs_review'
  sessionsCount: integer('sessions_count').notNull().default(1),
  lastStudiedAt: timestamp('last_studied_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  studySessions: many(studySessions),
  chatHistory: many(chatHistory),
  quizzes: many(quizzes),
  quizResults: many(quizResults),
  studyNotes: many(studyNotes),
  uploadedDocuments: many(uploadedDocuments),
  learningProgress: many(learningProgress),
}));

export const studySessionsRelations = relations(studySessions, ({ one, many }) => ({
  user: one(users, { fields: [studySessions.userId], references: [users.id] }),
  messages: many(chatHistory),
}));

export const uploadedDocumentsRelations = relations(uploadedDocuments, ({ one, many }) => ({
  user: one(users, { fields: [uploadedDocuments.userId], references: [users.id] }),
  chunks: many(documentChunks),
  chats: many(chatHistory),
}));

export const documentChunksRelations = relations(documentChunks, ({ one }) => ({
  document: one(uploadedDocuments, {
    fields: [documentChunks.documentId],
    references: [uploadedDocuments.id],
  }),
  user: one(users, { fields: [documentChunks.userId], references: [users.id] }),
}));

export const chatHistoryRelations = relations(chatHistory, ({ one }) => ({
  user: one(users, { fields: [chatHistory.userId], references: [users.id] }),
  session: one(studySessions, {
    fields: [chatHistory.sessionId],
    references: [studySessions.id],
  }),
  document: one(uploadedDocuments, {
    fields: [chatHistory.documentId],
    references: [uploadedDocuments.id],
  }),
}));

export const quizzesRelations = relations(quizzes, ({ one, many }) => ({
  user: one(users, { fields: [quizzes.userId], references: [users.id] }),
  questions: many(quizQuestions),
  results: many(quizResults),
}));

export const quizQuestionsRelations = relations(quizQuestions, ({ one }) => ({
  quiz: one(quizzes, { fields: [quizQuestions.quizId], references: [quizzes.id] }),
}));

export const quizResultsRelations = relations(quizResults, ({ one }) => ({
  user: one(users, { fields: [quizResults.userId], references: [users.id] }),
  quiz: one(quizzes, { fields: [quizResults.quizId], references: [quizzes.id] }),
}));

export const studyNotesRelations = relations(studyNotes, ({ one }) => ({
  user: one(users, { fields: [studyNotes.userId], references: [users.id] }),
}));

export const learningProgressRelations = relations(learningProgress, ({ one }) => ({
  user: one(users, { fields: [learningProgress.userId], references: [users.id] }),
}));
