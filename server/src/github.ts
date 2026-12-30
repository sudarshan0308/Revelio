/* ------------------------------------------------------------------ */
/* GitHub repo fetcher                                                */
/* Uses the public GitHub REST API (no auth required, rate limited).  */
/* Falls back to a deterministic sample repo when offline / rate-limited. */
/* ------------------------------------------------------------------ */

export interface RepoFile {
  path: string;
  content: string;
  size: number;
}

const GITHUB_API = 'https://api.github.com';
const DEFAULT_BRANCH = 'main';

const SAMPLE_REPO_FILES: RepoFile[] = [
  {
    path: 'src/index.ts',
    content: `import express from 'express';\nimport { Pool } from 'pg';\n\nconst app = express();\napp.use(express.json());\n\nconst pool = new Pool({ connectionString: process.env.DATABASE_URL });\n\napp.get('/api/users', async (_req, res) => {\n  const result = await pool.query('SELECT * FROM users');\n  res.json(result.rows);\n});\n\napp.listen(3000, () => console.log('server running'));\n`,
    size: 420,
  },
  {
    path: 'src/auth.ts',
    content: `import jwt from 'jsonwebtoken';\n\nconst SECRET = process.env.JWT_SECRET || 'placeholder-not-a-real-secret';\n\nexport function signToken(payload: object): string {\n  return jwt.sign(payload, SECRET, { expiresIn: '1h' });\n}\n\nexport function verifyToken(token: string): object {\n  return jwt.verify(token, SECRET) as object;\n}\n`,
    size: 310,
  },
  {
    path: 'src/utils.ts',
    content: `export function formatDate(d: Date): string {\n  return d.toISOString();\n}\n\nexport function debounce(fn: Function, wait: number) {\n  let timeout: NodeJS.Timeout;\n  return (...args: unknown[]) => {\n    clearTimeout(timeout);\n    timeout = setTimeout(() => fn(...args), wait);\n  };\n}\n`,
    size: 220,
  },
  {
    path: 'README.md',
    content: `# Sample Repo\n\nA Node.js/Express API with PostgreSQL and JWT auth.\n\n## Features\n- REST endpoints\n- User authentication\n- Database access via pg\n\n## Stack\nTypeScript, Express, PostgreSQL, JWT\n`,
    size: 190,
  },
  {
    path: 'package.json',
    content: `{\n  "name": "sample-api",\n  "dependencies": {\n    "express": "^4.19.2",\n    "pg": "^8.11.5",\n    "jsonwebtoken": "^9.0.0"\n  }\n}\n`,
    size: 110,
  },
];

/**
 * Parse a GitHub URL like https://github.com/owner/repo into { owner, repo }.
 */
export function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(url);
    if (u.hostname !== 'github.com' && u.hostname !== 'www.github.com') return null;
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1].replace(/\.git$/, '') };
  } catch {
    return null;
  }
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', () => controller.abort());
  }
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'revelio-fetcher' },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetch the recursive file tree of a public GitHub repo.
 * Returns file paths (and metadata). Falls back to the sample repo on any error.
 */
export async function fetchGitHubTree(
  owner: string,
  repo: string,
  ref: string = DEFAULT_BRANCH,
  signal?: AbortSignal
): Promise<{ files: RepoFile[]; fallbackUsed: boolean }> {
  try {
    const tree = await fetchJson<
      { tree: Array<{ path: string; type: string; size: number }>; truncated: boolean }
    >(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
      signal
    );

    const fileEntries = tree.tree.filter((e) => e.type === 'blob');
    if (fileEntries.length === 0) throw new Error('no files found');

    const files: RepoFile[] = [];
    // Limit concurrent fetches so we don't slam the API / run out of time.
    const batchSize = 8;
    for (let i = 0; i < fileEntries.length; i += batchSize) {
      const batch = fileEntries.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map((entry) => readRepoFile(owner, repo, entry.path, ref, signal))
      );
      results.forEach((f) => {
        if (f) files.push(f);
      });
    }

    return { files, fallbackUsed: false };
  } catch (err) {
    console.warn('[github] using fallback sample repo:', (err as Error).message);
    return { files: [...SAMPLE_REPO_FILES], fallbackUsed: true };
  }
}

/**
 * Read a single file's content from a GitHub repo via the Contents API.
 * Returns null if the file cannot be fetched (falls back to placeholder).
 */
export async function readRepoFile(
  owner: string,
  repo: string,
  filePath: string,
  ref: string = DEFAULT_BRANCH,
  signal?: AbortSignal
): Promise<RepoFile | null> {
  try {
    const data = await fetchJson<
      { content: string | null; encoding: string; size: number }
    >(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeURIComponent(filePath)}?ref=${encodeURIComponent(ref)}`,
      signal
    );

    if (!data.content) return null;
    const content = Buffer.from(data.content, 'base64').toString('utf8');
    return { path: filePath, content, size: data.size || content.length };
  } catch {
    return null;
  }
}
