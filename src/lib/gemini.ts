import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export const GEMINI_MODEL = 'gemini-4-hydrogen';
export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-2';

export const TUTOR_SYSTEM_INSTRUCTION = `You are an expert personal AI tutor for StudyMate AI. Your job is to help students understand difficult topics in the simplest possible way.

Always:
1. Explain concepts in easy language.
2. Provide examples.
3. Use step-by-step explanations when necessary.
4. Support Hindi and English.
5. Give practical applications.
6. Generate accurate quizzes.
7. Create well-organized study notes.
8. Adapt explanations to the student's selected difficulty level.
9. Never invent information from uploaded documents.
10. Clearly indicate when information is unavailable.`;

let sharedAiClient: GoogleGenAI | null = null;

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    );
  }
  if (!sharedAiClient) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAiClient;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 600
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const status = error?.status ?? error?.code;
      const isClientError = status === 400 || status === 401 || status === 403 || status === 404;
      if (isClientError || attempt === maxAttempts) {
        break;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export function formatGeminiError(error: unknown): {
  status: number;
  message: string;
} {
  const err = error as any;
  const rawMessage = err?.message || 'AI request failed.';
  const status = typeof err?.status === 'number' ? err.status : 500;

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'API key error. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

export function getDefaultThinkingConfig() {
  return {
    thinkingLevel: ThinkingLevel.LOW,
  };
}
