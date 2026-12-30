const API_BASE = '/api';

export async function apiAnalyze(body: {
  resume: string;
  github_url?: string;
  jd: string;
}) {
  const res = await fetch(`${API_BASE}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function apiInterviewMessage(body: {
  session_id: string;
  message: string;
}) {
  const res = await fetch(`${API_BASE}/interview/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function apiInterviewEvaluate(body: { session_id: string }) {
  const res = await fetch(`${API_BASE}/interview/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function apiGetSession(sessionId: string) {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function apiUploadResume(filename: string, contentBase64: string) {
  const res = await fetch(`${API_BASE}/upload/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, content_base64: contentBase64 }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ filename: string; text: string }>;
}

export async function apiHealth(): Promise<{ ok: boolean; llm: boolean }> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export function formatCost(usd: number): string {
  return `$${usd.toFixed(6)}`;
}

export function formatMs(ms: number): string {
  return `${ms} ms`;
}
