import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Common citation                                                    */
/* ------------------------------------------------------------------ */

export const ClaimCitationSchema = z.object({
  file_path: z.string(),
  start_line: z.number().nullable(),
  end_line: z.number().nullable(),
  snippet: z.string(),
});

export type ClaimCitation = z.infer<typeof ClaimCitationSchema>;

/* ------------------------------------------------------------------ */
/* Analyze report (resume <-> repo mismatch + citations)              */
/* ------------------------------------------------------------------ */

export const MatchedClaimSchema = z.object({
  claim: z.string(),
  evidence: z.string(),
  citations: z.array(ClaimCitationSchema),
});

export const MissingClaimSchema = z.object({
  claim: z.string(),
  reason: z.string(),
  suggested_fix: z.string().nullable(),
});

export const SecretWarningSchema = z.object({
  type: z.string(),
  file_path: z.string().nullable(),
  redacted: z.boolean(),
});

export const MismatchReportSchema = z.object({
  matched_claims: z.array(MatchedClaimSchema),
  missing_or_weak_claims: z.array(MissingClaimSchema),
  secret_warnings: z.array(SecretWarningSchema),
});

export type MismatchReport = z.infer<typeof MismatchReportSchema>;

/* ------------------------------------------------------------------ */
/* GitHub file                                                        */
/* ------------------------------------------------------------------ */

export const RepoFileSchema = z.object({
  path: z.string(),
  content: z.string(),
  size: z.number(),
});

export type RepoFile = z.infer<typeof RepoFileSchema>;

/* ------------------------------------------------------------------ */
/* Scorecard + 7-day roadmap                                          */
/* ------------------------------------------------------------------ */

export const RoadmapDaySchema = z.object({
  day: z.number().min(1).max(7),
  title: z.string(),
  task: z.string(),
  focus: z.enum([
    'coding',
    'system_design',
    'resume',
    'interview_prep',
    'projects',
  ]),
});

export const TraceSchema = z.object({
  prompt_tokens: z.number(),
  completion_tokens: z.number(),
  latency_ms: z.number(),
  estimated_cost_usd: z.number(),
  model: z.string(),
});

export const ScorecardSchema = z.object({
  overall_score: z.number().min(0).max(100),
  technical_depth: z.number().min(0).max(100),
  code_to_resume_match: z.number().min(0).max(100),
  system_design: z.number().min(0).max(100),
  communication: z.number().min(0).max(100),
  strengths: z.array(z.string()),
  weak_areas: z.array(z.string()),
  seven_day_roadmap: z.array(RoadmapDaySchema),
  traces: TraceSchema,
});

export type Scorecard = z.infer<typeof ScorecardSchema>;
export type RoadmapDay = z.infer<typeof RoadmapDaySchema>;
export type TurnTrace = z.infer<typeof TraceSchema>;

/* ------------------------------------------------------------------ */
/* Interview session & messages                                       */
/* ------------------------------------------------------------------ */

export const InterviewMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  citations: z.array(ClaimCitationSchema).optional(),
  turn: z.number(),
});

export type InterviewMessage = z.infer<typeof InterviewMessageSchema>;

export const InterviewSessionSchema = z.object({
  id: z.string(),
  resume: z.string().optional(),
  github_url: z.string().optional(),
  jd: z.string().optional(),
  mismatch_report: MismatchReportSchema.optional(),
  scorecard: ScorecardSchema.optional(),
  messages: z.array(InterviewMessageSchema),
  weak_areas: z.array(z.string()).default([]),
  current_turn: z.number().default(0),
  created_at: z.string(),
  updated_at: z.string(),
});

export type InterviewSession = z.infer<typeof InterviewSessionSchema>;

/* ------------------------------------------------------------------ */
/* Request / response shapes                                          */
/* ------------------------------------------------------------------ */

export const AnalyzeRequestSchema = z.object({
  resume: z.string().min(1, 'Resume is required'),
  github_url: z.string().optional(),
  jd: z.string().min(1, 'Job description is required'),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeResponseSchema = z.object({
  session_id: z.string(),
  repo_files: z.array(RepoFileSchema),
  mismatch_report: MismatchReportSchema,
  secret_warnings: z.array(SecretWarningSchema),
  traces: TraceSchema,
});

export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const InterviewMessageRequestSchema = z.object({
  session_id: z.string(),
  message: z.string().min(1, 'Message is required'),
});

export type InterviewMessageRequest = z.infer<typeof InterviewMessageRequestSchema>;

export const InterviewMessageResponseSchema = z.object({
  session_id: z.string(),
  reply: z.string(),
  citations: z.array(ClaimCitationSchema).optional(),
  turn: z.number(),
  finished: z.boolean().default(false),
  traces: TraceSchema,
});

export type InterviewMessageResponse = z.infer<typeof InterviewMessageResponseSchema>;

export const InterviewEvaluateRequestSchema = z.object({
  session_id: z.string(),
});

export type InterviewEvaluateRequest = z.infer<typeof InterviewEvaluateRequestSchema>;

export const InterviewEvaluateResponseSchema = z.object({
  session_id: z.string(),
  scorecard: ScorecardSchema,
});

export type InterviewEvaluateResponse = z.infer<typeof InterviewEvaluateResponseSchema>;
