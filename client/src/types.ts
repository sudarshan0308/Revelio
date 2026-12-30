export type RepoFile = {
  path: string;
  content: string;
  size: number;
};

export type ClaimCitation = {
  file_path: string;
  start_line: number | null;
  end_line: number | null;
  snippet: string;
};

export type MatchedClaim = {
  claim: string;
  evidence: string;
  citations: ClaimCitation[];
};

export type MissingClaim = {
  claim: string;
  reason: string;
  suggested_fix: string | null;
};

export type SecretWarning = {
  type: string;
  file_path: string | null;
  redacted: boolean;
};

export type MismatchReport = {
  matched_claims: MatchedClaim[];
  missing_or_weak_claims: MissingClaim[];
  secret_warnings: SecretWarning[];
};

export type TurnTrace = {
  prompt_tokens: number;
  completion_tokens: number;
  latency_ms: number;
  estimated_cost_usd: number;
  model: string;
};

export type RoadmapDay = {
  day: number;
  title: string;
  task: string;
  focus: 'coding' | 'system_design' | 'resume' | 'interview_prep' | 'projects';
};

export type Scorecard = {
  overall_score: number;
  technical_depth: number;
  code_to_resume_match: number;
  system_design: number;
  communication: number;
  strengths: string[];
  weak_areas: string[];
  seven_day_roadmap: RoadmapDay[];
  traces: TurnTrace;
};

export type InterviewMessage = {
  role: 'user' | 'assistant';
  content: string;
  citations?: ClaimCitation[];
  turn: number;
};

export type AnalyzeResponse = {
  session_id: string;
  repo_files: RepoFile[];
  mismatch_report: MismatchReport;
  secret_warnings: SecretWarning[];
  traces: TurnTrace;
};

export type InterviewMessageResponse = {
  session_id: string;
  reply: string;
  citations?: ClaimCitation[];
  turn: number;
  finished: boolean;
  traces: TurnTrace;
};

export type InterviewEvaluateResponse = {
  session_id: string;
  scorecard: Scorecard;
};

export type SessionSummary = {
  id: string;
  created_at: string;
  updated_at: string;
};
