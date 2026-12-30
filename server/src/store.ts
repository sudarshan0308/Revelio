import { env } from './config';
import { InterviewSession } from './types';

/* ------------------------------------------------------------------ */
/* In-memory session store                                            */
/* ------------------------------------------------------------------ */

const sessions = new Map<string, InterviewSession>();

export interface SessionStore {
  create(session: InterviewSession): Promise<void>;
  get(id: string): Promise<InterviewSession | undefined>;
  update(id: string, patch: Partial<InterviewSession>): Promise<InterviewSession | undefined>;
  list(): Promise<InterviewSession[]>;
}

export class InMemoryStore implements SessionStore {
  async create(session: InterviewSession): Promise<void> {
    sessions.set(session.id, session);
  }

  async get(id: string): Promise<InterviewSession | undefined> {
    return sessions.get(id);
  }

  async update(id: string, patch: Partial<InterviewSession>): Promise<InterviewSession | undefined> {
    const existing = sessions.get(id);
    if (!existing) return undefined;
    const merged = { ...existing, ...patch, updated_at: new Date().toISOString() };
    sessions.set(id, merged);
    return merged;
  }

  async list(): Promise<InterviewSession[]> {
    return Array.from(sessions.values());
  }
}

export const store: SessionStore = new InMemoryStore();

/* ------------------------------------------------------------------ */
/* Optional PostgreSQL store (lazy, only when DATABASE_URL is set)    */
/* ------------------------------------------------------------------ */

let pgStore: SessionStore | undefined;
let pgStoreResolved = false;

export async function getStore(): Promise<SessionStore> {
  if (env.useInMemoryStore) return store;
  if (pgStoreResolved) return pgStore ?? store;
  pgStoreResolved = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pgModule = require('pg');
    const { Pool } = pgModule;
    const pool = new Pool({ connectionString: env.databaseUrl });
    pgStore = new PgStore(pool);
    return pgStore;
  } catch {
    // pg not installed or unreachable -> fall back to in-memory
    return store;
  }
}

class PgStore implements SessionStore {
  constructor(private pool: any) {}

  private async ensureSchema(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        data JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
  }

  async create(session: InterviewSession): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      'INSERT INTO sessions (id, data, created_at, updated_at) VALUES ($1, $2, $3, $4)',
      [session.id, JSON.stringify(session), session.created_at, session.updated_at]
    );
  }

  async get(id: string): Promise<InterviewSession | undefined> {
    await this.ensureSchema();
    const res = await this.pool.query('SELECT data FROM sessions WHERE id = $1', [id]);
    if (res.rowCount === 0) return undefined;
    return res.rows[0].data as InterviewSession;
  }

  async update(id: string, patch: Partial<InterviewSession>): Promise<InterviewSession | undefined> {
    await this.ensureSchema();
    const existing = await this.get(id);
    if (!existing) return undefined;
    const merged = { ...existing, ...patch, updated_at: new Date().toISOString() };
    await this.pool.query(
      'UPDATE sessions SET data = $2, updated_at = $3 WHERE id = $1',
      [id, JSON.stringify(merged), merged.updated_at]
    );
    return merged;
  }

  async list(): Promise<InterviewSession[]> {
    await this.ensureSchema();
    const res = await this.pool.query('SELECT data FROM sessions ORDER BY updated_at DESC');
    return res.rows.map((row: any) => row.data as InterviewSession);
  }
}