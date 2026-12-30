import { config as dotenvConfig } from 'dotenv';

dotenvConfig();

export interface Env {
  port: number;
  corsOrigin: string;
  openRouterApiKey: string | undefined;
  openAiApiKey: string | undefined;
  llmModel: string;
  llmBaseUrl: string;
  databaseUrl: string | undefined;
  useInMemoryStore: boolean;
}

function readEnv(): Env {
  const port = parseInt(process.env.PORT || '4000', 10) || 4000;
  return {
    port,
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    openRouterApiKey: process.env.OPENROUTER_API_KEY || undefined,
    openAiApiKey: process.env.OPENAI_API_KEY || undefined,
    llmModel: process.env.LLM_MODEL || 'openrouter/auto',
    llmBaseUrl: process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1',
    databaseUrl: process.env.DATABASE_URL || undefined,
    useInMemoryStore: !process.env.DATABASE_URL,
  };
}

export const env = readEnv();

export function hasLlmKey(): boolean {
  return Boolean(env.openRouterApiKey || env.openAiApiKey);
}
