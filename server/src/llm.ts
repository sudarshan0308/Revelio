import { env } from './config';
import type {
  TurnTrace,
  MismatchReport,
  Scorecard,
  RoadmapDay,
  ClaimCitation,
  InterviewMessage,
} from './types';

/* ------------------------------------------------------------------ */
/* Token / cost estimation (rough, no heavy tokenizer dependency)     */
/* ------------------------------------------------------------------ */

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function estimateCost(promptTokens: number, completionTokens: number): number {
  return (promptTokens * 0.0015 + completionTokens * 0.002) / 1000;
}

function nowMs(): number {
  return Number(process.hrtime.bigint() / 1000000n);
}

/* ------------------------------------------------------------------ */
/* Deterministic fallback engine                                      */
/* ------------------------------------------------------------------ */

const TECH_KEYWORDS = [
  'javascript', 'typescript', 'react', 'node', 'express', 'python', 'java',
  'go', 'rust', 'c++', 'c#', 'sql', 'postgresql', 'mysql', 'mongodb',
  'redis', 'docker', 'kubernetes', 'aws', 'gcp', 'azure', 'git', 'github',
  'html', 'css', 'tailwind', 'next', 'nuxt', 'vue', 'angular', 'svelte',
  'graphql', 'rest', 'api', 'websocket', 'jwt', 'oauth', 'ci/cd', 'github actions',
  'jest', 'pytest', 'playwright', 'cypress', 'webpack', 'vite', 'babel',
  'elasticsearch', 'rabbitmq', 'kafka', 'nginx', 'lambda', 'terraform',
  'rag', 'vector', 'embedding', 'llm', 'langchain', 'pinecone', 'chroma',
];

function keywordScore(text: string, keyword: string): number {
  const re = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
  const matches = text.match(re);
  return matches ? matches.length : 0;
}

function extractClaims(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const kw of TECH_KEYWORDS) {
    if (keywordScore(lower, kw) > 0) found.add(kw);
  }
  return Array.from(found);
}

function findEvidence(
  claim: string,
  files: Array<{ path: string; content: string }>
): ClaimCitation[] {
  const citations: ClaimCitation[] = [];
  const lines = files.flatMap((f) =>
    f.content.split('\n').map((line, i) => ({ file: f.path, line: i + 1, text: line }))
  );
  const kw = claim.toLowerCase();
  for (const { file, line, text } of lines) {
    if (text.toLowerCase().includes(kw)) {
      citations.push({
        file_path: file,
        start_line: line,
        end_line: line,
        snippet: text.trim().slice(0, 120),
      });
      if (citations.length >= 2) break;
    }
  }
  return citations;
}

export async function fallbackAnalyze(
  resume: string,
  jd: string,
  files: Array<{ path: string; content: string }>
): Promise<{
  report: MismatchReport;
  secretWarnings: Array<{ type: string; file_path: string | null; redacted: boolean }>;
  trace: TurnTrace;
}> {
  const start = nowMs();
  const allText = [resume, jd, ...files.map((f) => f.content)].join('\n');
  const resumeClaims = extractClaims(resume);
  const jdClaims = extractClaims(jd);
  const repoText = files.map((f) => f.content).join('\n').toLowerCase();

  const matched: MismatchReport['matched_claims'] = [];
  const missing: MismatchReport['missing_or_weak_claims'] = [];

  const allClaims = [...new Set([...resumeClaims, ...jdClaims])];
  for (const claim of allClaims) {
    const citations = findEvidence(claim, files);
    const inRepo = repoText.includes(claim.toLowerCase());
    if (citations.length > 0 || inRepo) {
      matched.push({
        claim,
        evidence: citations.length > 0
          ? `Found "${claim}" in ${citations.length} location(s) in the repo.`
          : `Referenced in repo context (no direct code citation).`,
        citations,
      });
    } else {
      missing.push({
        claim,
        reason: `Resume/JD mention "${claim}" but no evidence found in repository files.`,
        suggested_fix: `Add a small module or README section demonstrating ${claim} usage in the repo.`,
      });
    }
  }

  const secretWarnings: Array<{ type: string; file_path: string | null; redacted: boolean }> = [];
  for (const f of files) {
    const low = f.content.toLowerCase();
    if (/(sk_live|sk_test|AKIA|ghp_)[A-Za-z0-9]/.test(low)) {
      secretWarnings.push({ type: 'possible_secret', file_path: f.path, redacted: true });
    }
  }

  const end = nowMs();
  const trace: TurnTrace = {
    prompt_tokens: estimateTokens(allText),
    completion_tokens: estimateTokens(JSON.stringify({ matched, missing })),
    latency_ms: Number(end - start),
    estimated_cost_usd: 0,
    model: 'deterministic-fallback',
  };

  return {
    report: { matched_claims: matched, missing_or_weak_claims: missing, secret_warnings: secretWarnings },
    secretWarnings,
    trace,
  };
}

export async function fallbackInterviewTurn(
  session: { resume?: string; jd?: string; mismatch_report?: MismatchReport; messages: InterviewMessage[]; weak_areas: string[] },
  userMessage: string
): Promise<{
  reply: string;
  citations: ClaimCitation[];
  trace: TurnTrace;
  finished: boolean;
}> {
  const start = nowMs();
  const turn = (session.messages.filter((m) => m.role === 'assistant').length || 0) + 1;
  const maxTurns = 6;

  const report = session.mismatch_report;
  const weak = session.weak_areas.slice();
  const repoCitations: ClaimCitation[] = [];

  let citationRef: ClaimCitation | undefined;
  if (report?.matched_claims?.length) {
    const m = report.matched_claims[Math.floor(Math.random() * report.matched_claims.length)];
    if (m.citations.length) citationRef = m.citations[0];
  }

  let reply: string;
  let finished = false;

  if (turn === 1) {
    const topic = citationRef
      ? `your use of ${citationRef.snippet.slice(0, 60)} in ${citationRef.file_path}`
      : 'the technologies listed in your resume';
    reply = `Welcome to your mock interview! I've reviewed your resume, the job description, and your repository. Let's start with one question:\n\nCan you walk me through how ${topic} works, and what you'd change to make it more production-ready?`;
    if (citationRef) repoCitations.push(citationRef);
  } else if (turn >= maxTurns) {
    finished = true;
    const areas = weak.length ? weak.join(', ') : 'overall technical communication';
    reply = `That's the end of the interview. Thank you! We covered: ${areas}.\n\nClick "Finish & Evaluate" to receive your scorecard and 7-day roadmap.`;
  } else {
    const prev = userMessage.trim();
    const shallow = prev.length < 40 || /^(yes|no|kinda|sort of|maybe)\b/i.test(prev);
    const topic = citationRef
      ? `the ${citationRef.file_path} snippet`
      : 'that topic';
    if (shallow) {
      reply = `That answer felt a bit brief. Let's go deeper on ${topic}:\n\nCan you describe a specific bug or edge case you hit while implementing it, and how you resolved it?`;
    } else {
      const nextWeak = weak.length ? weak[0] : 'system design';
      reply = `Good point. Here's a follow-up on ${topic}:\n\nHow would you scale or refactor this if traffic grew 10x? What trade-offs would you consider?`;
      if (!weak.includes(nextWeak)) weak.push(nextWeak);
    }
    if (citationRef) repoCitations.push(citationRef);
  }

  const end = nowMs();
  const trace: TurnTrace = {
    prompt_tokens: estimateTokens(userMessage + JSON.stringify(session)),
    completion_tokens: estimateTokens(reply),
    latency_ms: Number(end - start),
    estimated_cost_usd: 0,
    model: 'deterministic-fallback',
  };

  return { reply, citations: repoCitations, trace, finished };
}

export async function fallbackEvaluate(
  session: { messages: InterviewMessage[]; mismatch_report?: MismatchReport; weak_areas: string[]; jd?: string; resume?: string },
  traceOverride?: TurnTrace
): Promise<{ scorecard: Scorecard; trace: TurnTrace }> {
  const start = nowMs();
  const turnCount = session.messages.filter((m) => m.role === 'user').length;
  const weak = session.weak_areas.slice();

  const communication = Math.min(95, Math.max(40, 60 + turnCount * 5 + (session.messages.length * 2)));
  const technical_depth = Math.min(90, Math.max(35, 55 + (session.mismatch_report?.matched_claims?.length || 0) * 4));
  const code_to_resume_match = Math.min(92, Math.max(30, 50 + (session.mismatch_report?.matched_claims?.length || 0) * 5));
  const system_design = Math.min(88, Math.max(30, 45 + weak.length * 3));
  const overall = Math.round((communication + technical_depth + code_to_resume_match + system_design) / 4);

  const strengths: string[] = [];
  if (technical_depth >= 70) strengths.push('Solid technical fundamentals');
  if (code_to_resume_match >= 70) strengths.push('Resume aligns well with repo evidence');
  if (communication >= 70) strengths.push('Clear, structured communication');
  if (strengths.length === 0) strengths.push('Completed the interview session');

  const weakAreas: string[] = weak.length ? weak : ['System design trade-offs', 'Testing strategy'];
  if (weakAreas.length > 4) weakAreas.length = 4;

  const roadmap: RoadmapDay[] = [
    { day: 1, title: 'Resume Repo Alignment', task: 'Add README sections or code modules demonstrating each top resume skill with real repo citations.', focus: 'resume' },
    { day: 2, title: 'Deep Dive: Core Stack', task: 'Implement a small feature end-to-end in your primary language and write unit tests for it.', focus: 'coding' },
    { day: 3, title: 'System Design Basics', task: 'Sketch a box-and-arrow diagram of your app architecture; identify the single point of failure.', focus: 'system_design' },
    { day: 4, title: 'Weak Area: ' + (weakAreas[0] || 'System Design'), task: 'Study one targeted topic (e.g., caching, load balancing, concurrency) and build a prototype.', focus: 'system_design' },
    { day: 5, title: 'Interview Practice', task: 'Do a timed mock interview answering one question at a time, citing file paths like you did here.', focus: 'interview_prep' },
    { day: 6, title: 'Project Polish', task: 'Refactor the weakest module in your repo; add error handling, logging, and a README.', focus: 'projects' },
    { day: 7, title: 'Final Review', task: 'Review your JD match report, close remaining gaps, and prepare 3 questions to ask your interviewer.', focus: 'interview_prep' },
  ];

  const end = nowMs();
  const trace: TurnTrace = traceOverride || {
    prompt_tokens: estimateTokens(JSON.stringify(session)),
    completion_tokens: estimateTokens(JSON.stringify({ scorecard: {} })),
    latency_ms: Number(end - start),
    estimated_cost_usd: 0,
    model: 'deterministic-fallback',
  };

  return {
    scorecard: {
      overall_score: overall,
      technical_depth,
      code_to_resume_match,
      system_design,
      communication,
      strengths,
      weak_areas: weakAreas,
      seven_day_roadmap: roadmap,
      traces: trace,
    },
    trace,
  };
}

/* ------------------------------------------------------------------ */
/* Real LLM call (OpenRouter / OpenAI-compatible)                     */
/* ------------------------------------------------------------------ */

async function callRealLLM(
  messages: Array<{ role: string; content: string }>,
  options?: { temperature?: number; max_tokens?: number }
): Promise<LLMResult> {
  const apiKey = env.openRouterApiKey || env.openAiApiKey;
  if (!apiKey) throw new Error('No LLM API key configured');

  const baseUrl = env.openRouterApiKey ? env.llmBaseUrl : 'https://api.openai.com/v1';
  const model = env.llmModel;

  const payload = {
    model,
    messages,
    temperature: options?.temperature ?? 0.4,
    max_tokens: options?.max_tokens ?? 1200,
    stream: false,
  };

  const start = nowMs();
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...(env.openRouterApiKey
        ? {
          'HTTP-Referer': 'https://revelio.local',
          'X-Title': 'Revelio',
        }
        : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`LLM API ${res.status}: ${body}`);
  }

  const data = (await res.json()) as any;
  const end = nowMs();

  const text: string = data.choices?.[0]?.message?.content || '';
  const usage = data.usage || {};
  const promptTokens = Number(usage.prompt_tokens) || estimateTokens(JSON.stringify(messages));
  const completionTokens = Number(usage.completion_tokens) || estimateTokens(text);

  return {
    text,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    latency_ms: Number(end - start),
    estimated_cost_usd: estimateCost(promptTokens, completionTokens),
    model: data.model || model,
  };
}

export interface LLMResult {
  text: string;
  prompt_tokens: number;
  completion_tokens: number;
  latency_ms: number;
  estimated_cost_usd: number;
  model: string;
}

function hasLlmKey(): boolean {
  return Boolean(env.openRouterApiKey || env.openAiApiKey);
}

export class LLMClient {
  async chat(messages: Array<{ role: string; content: string }>): Promise<LLMResult> {
    return callRealLLM(messages);
  }

  async analyzeResumeVsRepo(
    resume: string,
    jd: string,
    files: Array<{ path: string; content: string; size?: number }>
  ): Promise<{ report: MismatchReport; trace: TurnTrace }> {
    if (hasLlmKey()) {
      try {
        const fileSummary = files
          .map((f) => `--- ${f.path} (${f.size ?? f.content.length} chars) ---\n${f.content.slice(0, 2500)}`)
          .join('\n\n');
        const prompt = `You are a code-to-resume mismatch auditor.

RESUME:
${resume}

JOB DESCRIPTION:
${jd}

REPOSITORY FILES:
${fileSummary}

Task: Compare claimed skills/technologies in the Resume & JD against actual evidence in the repository files.

Return STRICT JSON:
{
  "matched_claims": [{"claim": string, "evidence": string, "citations": [{"file_path": string, "start_line": number|null, "end_line": number|null, "snippet": string}]}],
  "missing_or_weak_claims": [{"claim": string, "reason": string, "suggested_fix": string|null}],
  "secret_warnings": [{"type": string, "file_path": string|null, "redacted": boolean}]
}

Rules:
- Only mark a claim matched if you can cite a real file_path and snippet.
- Be precise; cite exact file paths and line-ish snippets.
- If you detect API keys/tokens/credentials, add them to secret_warnings.
- Output ONLY valid JSON, no markdown fences.`;

        const result = await this.chat([
          { role: 'system', content: 'You output only strict JSON. No markdown fences.' },
          { role: 'user', content: prompt },
        ]);
        const parsed = JSON.parse(result.text);
        const report: MismatchReport = {
          matched_claims: parsed.matched_claims || [],
          missing_or_weak_claims: parsed.missing_or_weak_claims || [],
          secret_warnings: parsed.secret_warnings || [],
        };
        const trace: TurnTrace = {
          prompt_tokens: result.prompt_tokens,
          completion_tokens: result.completion_tokens,
          latency_ms: result.latency_ms,
          estimated_cost_usd: result.estimated_cost_usd,
          model: result.model,
        };
        return { report, trace };
      } catch (err) {
        console.warn('[llm] real analyze failed, using fallback:', (err as Error).message);
      }
    }
    const fb = await fallbackAnalyze(resume, jd, files);
    return { report: fb.report, trace: fb.trace };
  }

  async interviewTurn(
    session: { resume?: string; jd?: string; mismatch_report?: MismatchReport; messages: InterviewMessage[]; weak_areas: string[] },
    userMessage: string
  ): Promise<{ reply: string; citations: ClaimCitation[]; trace: TurnTrace; finished: boolean }> {
    if (hasLlmKey()) {
      try {
        const history = session.messages.map((m) => `${m.role}: ${m.content}`).join('\n');
        const report = session.mismatch_report;
        const weak = session.weak_areas.join(', ') || 'none';
        const citationsHint = report?.matched_claims
          .flatMap((m) => m.citations.map((c) => `${c.file_path}:${c.snippet}`))
          .slice(0, 5)
          .join('; ') || 'none yet';

        const prompt = `You are an adaptive technical interviewer.

SESSION CONTEXT:
- Resume provided: ${Boolean(session.resume)}
- JD provided: ${Boolean(session.jd)}
- Weak areas so far: ${weak}
- Repo citations available: ${citationsHint}
- Conversation history:
${history}

CURRENT USER ANSWER:
${userMessage}

Rules:
- Ask ONE crisp technical question at a time.
- Reference exact repo file paths inside questions when relevant.
- If the user's answer is shallow or wrong, ask a targeted follow-up/cross-question.
- Keep each reply under ~120 words.
- If this is turn 6+, say the interview is finished and direct them to "Finish & Evaluate".
- Output ONLY the assistant's reply text (no JSON, no labels).`;

        const result = await this.chat([
          { role: 'system', content: 'You are a concise technical interviewer. Output only plain text replies.' },
          { role: 'user', content: prompt },
        ]);
        const trace: TurnTrace = {
          prompt_tokens: result.prompt_tokens,
          completion_tokens: result.completion_tokens,
          latency_ms: result.latency_ms,
          estimated_cost_usd: result.estimated_cost_usd,
          model: result.model,
        };
        return { reply: result.text.trim(), citations: [], trace, finished: /finish|evaluate/i.test(result.text) };
      } catch (err) {
        console.warn('[llm] real interview failed, using fallback:', (err as Error).message);
      }
    }
    return fallbackInterviewTurn(session, userMessage);
  }

  async evaluateSession(
    session: { messages: InterviewMessage[]; mismatch_report?: MismatchReport; weak_areas: string[]; jd?: string; resume?: string }
  ): Promise<{ scorecard: Scorecard; trace: TurnTrace }> {
    if (hasLlmKey()) {
      try {
        const history = session.messages.map((m) => `${m.role}: ${m.content}`).join('\n');
        const prompt = `You are an interview evaluator. Given the conversation below, produce a STRICT JSON scorecard.

CONVERSATION:
${history}

MISMATCH REPORT SUMMARY:
${JSON.stringify(session.mismatch_report?.matched_claims?.map((m) => m.claim) || [])}

WEAK AREAS: ${session.weak_areas.join(', ') || 'none'}

Return STRICT JSON:
{
  "overall_score": number(0-100),
  "technical_depth": number(0-100),
  "code_to_resume_match": number(0-100),
  "system_design": number(0-100),
  "communication": number(0-100),
  "strengths": [string],
  "weak_areas": [string],
  "seven_day_roadmap": [{"day": 1-7, "title": string, "task": string, "focus": "coding"|"system_design"|"resume"|"interview_prep"|"projects"}]
}

Output ONLY valid JSON, no markdown fences.`;

        const result = await this.chat([
          { role: 'system', content: 'You output only strict JSON. No markdown fences.' },
          { role: 'user', content: prompt },
        ]);
        const parsed = JSON.parse(result.text);
        const trace: TurnTrace = {
          prompt_tokens: result.prompt_tokens,
          completion_tokens: result.completion_tokens,
          latency_ms: result.latency_ms,
          estimated_cost_usd: result.estimated_cost_usd,
          model: result.model,
        };
        return {
          scorecard: {
            ...parsed,
            traces: trace,
          },
          trace,
        };
      } catch (err) {
        console.warn('[llm] real evaluate failed, using fallback:', (err as Error).message);
      }
    }
    return fallbackEvaluate(session);
  }
}

export const llm = new LLMClient();