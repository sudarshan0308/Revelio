import crypto from 'crypto';
import { Request, Response } from 'express';
import { z } from 'zod';
import { getStore } from './store';
import { llm } from './llm';
import { parseGitHubUrl, fetchGitHubTree } from './github';
import { redactSecretsInFiles, redactSecrets } from './redact';
import type {
  AnalyzeResponse,
  InterviewSession,
} from './types';

const AnalyzeRequestSchema = z.object({
  resume: z.string().min(1, 'Resume is required'),
  github_url: z.string().optional(),
  jd: z.string().min(1, 'Job description is required'),
});

export async function handleAnalyze(req: Request, res: Response): Promise<void> {
  const start = Date.now();
  try {
    const parsed = AnalyzeRequestSchema.parse(req.body);
    const { resume, github_url, jd } = parsed;

    // 1. Fetch repo files (or empty if no github url)
    let files: Array<{ path: string; content: string }> = [];
    if (github_url) {
      const info = parseGitHubUrl(github_url);
      if (info) {
        const result = await fetchGitHubTree(info.owner, info.repo);
        files = result.files;
      }
    }

    // 2. Redact secrets in repo files + resume + jd BEFORE any LLM call
    const { files: cleanedFiles, warnings: fileWarnings } = redactSecretsInFiles(files);
    const resumeClean = redactSecrets(resume);
    const jdClean = redactSecrets(jd);

    const allSecretWarnings: Array<{ type: string; file_path: string | null; redacted: boolean }> = [
      ...fileWarnings.map((w) => ({ type: w.type, file_path: w.file_path, redacted: w.redacted })),
      ...resumeClean.warnings.map((w) => ({ type: w.type, file_path: null, redacted: w.redacted })),
      ...jdClean.warnings.map((w) => ({ type: w.type, file_path: null, redacted: w.redacted })),
    ];

    // 3. Run mismatch analysis (LLM or deterministic fallback)
    const { report, trace: analyzeTrace } = await llm.analyzeResumeVsRepo(
      resumeClean.text,
      jdClean.text,
      cleanedFiles
    );

    // 4. Build session
    const sessionId = crypto.randomUUID();
    const now = new Date().toISOString();
    const session: InterviewSession = {
      id: sessionId,
      resume: resumeClean.text,
      github_url: github_url || undefined,
      jd: jdClean.text,
      mismatch_report: report,
      messages: [],
      weak_areas: report.missing_or_weak_claims.map((c) => c.claim),
      current_turn: 0,
      created_at: now,
      updated_at: now,
    };

    const store = await getStore();
    await store.create(session);

    const response: AnalyzeResponse = {
      session_id: sessionId,
      repo_files: cleanedFiles.map((f) => ({ path: f.path, content: f.content, size: f.content.length })),
      mismatch_report: report,
      secret_warnings: allSecretWarnings,
      traces: {
        ...analyzeTrace,
        latency_ms: Date.now() - start,
      },
    };

    res.json(response);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Analyze failed' });
  }
}
