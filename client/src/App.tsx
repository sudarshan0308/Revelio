import { useEffect, useState } from 'react';
import { FileWarning, GraduationCap, Activity, Sparkles, ShieldCheck } from 'lucide-react';
import type {
  AnalyzeResponse,
  Scorecard,
  InterviewEvaluateResponse,
} from './types';
import { apiInterviewEvaluate, apiHealth } from './api';
import { SetupPanel } from './components/SetupPanel';
import { InterviewChat } from './components/InterviewChat';
import { MismatchCitations } from './components/MismatchCitations';
import { ScorecardRoadmap } from './components/ScorecardRoadmap';
import { CostTraceBar } from './components/CostTraceBar';
import { StatusPill, EmptyState, IconBadge } from './components/ui';

type TabKey = 'citations' | 'scorecard' | 'traces';

export default function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResponse | null>(null);
  const [scorecard, setScorecard] = useState<Scorecard | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('citations');
  const [llmLive, setLlmLive] = useState(false);

  useEffect(() => {
    apiHealth()
      .then((h) => setLlmLive(Boolean(h.llm)))
      .catch(() => setLlmLive(false));
  }, []);

  const handleAnalyzeComplete = (result: AnalyzeResponse) => {
    setAnalyzeResult(result);
    setSessionId(result.session_id);
    setScorecard(null);
    setEvalError(null);
    setActiveTab('citations');
  };

  const handleFinishEvaluate = async () => {
    if (!sessionId) return;
    setEvalError(null);
    setEvaluating(true);
    try {
      const res = (await apiInterviewEvaluate({ session_id: sessionId })) as InterviewEvaluateResponse;
      if (res.scorecard) {
        setScorecard(res.scorecard);
        setActiveTab('scorecard');
      }
    } catch (err) {
      setEvalError((err as Error).message || 'Evaluation failed');
    } finally {
      setEvaluating(false);
    }
  };

  const tabs: { key: TabKey; label: string; icon: typeof FileWarning; disabled: boolean }[] = [
    { key: 'citations', label: 'Mismatch Citations', icon: FileWarning, disabled: !analyzeResult },
    { key: 'scorecard', label: 'Scorecard & Roadmap', icon: GraduationCap, disabled: !scorecard },
    { key: 'traces', label: 'Cost & Guardrail Traces', icon: Activity, disabled: !analyzeResult },
  ];

  return (
    <div className="relative min-h-screen text-slate-900">
      {/* Header — glass bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-6 py-3.5 flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-glow-indigo">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <span className="absolute -inset-1 rounded-xl bg-indigo-500/30 blur-lg -z-10" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold leading-tight bg-gradient-to-r from-slate-900 via-indigo-700 to-cyan-600 bg-clip-text text-transparent">
              Revelio
            </h1>
            <p className="text-[11px] text-slate-600 truncate">
              Live Career &amp; Repo-to-Interview Simulator
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200/60 bg-slate-100/70 px-2.5 py-1 text-[11px] text-slate-600">
              <Sparkles className="w-3 h-3 text-indigo-500" /> Repo-grounded
            </span>
            <StatusPill live={llmLive} />
          </div>
        </div>
      </header>

      {/* Split screen */}
      <main className="max-w-[1600px] mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left column: setup + chat */}
        <div className="flex flex-col gap-6 min-w-0">
          <SetupPanel onAnalyzeComplete={handleAnalyzeComplete} />
          {sessionId ? (
            <div className="flex-1 min-h-[420px]">
              <InterviewChat
                sessionId={sessionId}
                onFinishEvaluate={handleFinishEvaluate}
                evaluating={evaluating}
              />
            </div>
          ) : (
            <div className="glass p-2 animate-fade-up">
              <EmptyState
                icon="wand"
                title="Ready when you are"
                hint="Analyze a resume + GitHub repo to start an adaptive, evidence-cited mock interview."
              />
            </div>
          )}
        </div>

        {/* Right column: tabs */}
        <div className="min-w-0">
          <div className="glass overflow-hidden">
            {/* Tab bar */}
            <div className="flex border-b border-slate-200/80 overflow-x-auto no-scrollbar bg-white/60 backdrop-blur-sm">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    disabled={t.disabled}
                    onClick={() => setActiveTab(t.key)}
                    className={`relative flex items-center gap-2 px-4 py-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-indigo-600'
                        : 'text-slate-600 hover:text-slate-800 disabled:opacity-40 disabled:hover:text-slate-600'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-cyan-500' : ''}`} />
                    {t.label}
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab content */}
            <div className="p-5">
              {activeTab === 'citations' && analyzeResult && (
                <MismatchCitations
                  report={analyzeResult.mismatch_report}
                  secretWarnings={analyzeResult.secret_warnings}
                />
              )}

              {activeTab === 'citations' && !analyzeResult && (
                <EmptyState
                  icon="radar"
                  title="No citations yet"
                  hint="Run an analysis to see which resume claims are backed by real repository evidence — and which are missing."
                />
              )}

              {activeTab === 'scorecard' && scorecard && (
                <ScorecardRoadmap scorecard={scorecard} />
              )}

              {activeTab === 'scorecard' && !scorecard && (
                <EmptyState
                  icon="radar"
                  title="No scorecard yet"
                  hint="Complete the mock interview, then click “Finish & Evaluate” to generate your scorecard and 7-day roadmap."
                />
              )}

              {activeTab === 'traces' && analyzeResult && (
                <div className="space-y-4 animate-tab-in">
                  <CostTraceBar
                    traces={[analyzeResult.traces]}
                    label="Analyze trace"
                    subtitle="Token usage, latency, and estimated API cost for the analyze run."
                  />
                  {scorecard && (
                    <CostTraceBar
                      traces={[scorecard.traces]}
                      label="Evaluate trace"
                      subtitle="Token usage, latency, and estimated API cost for the scorecard run."
                    />
                  )}

                  {/* Guardrail summary */}
                  <div className="glass p-4">
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <IconBadge tone="emerald">
                        <ShieldCheck className="w-4 h-4" />
                      </IconBadge>
                      <h3 className="text-sm font-semibold text-slate-100">Secret guardrail</h3>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Automatic pre-LLM redaction of API keys, tokens, and credentials found in the
                      repository, resume, or job description.
                    </p>
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                        analyzeResult.secret_warnings.length === 0
                          ? 'border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-300'
                          : 'border-amber-400/25 bg-amber-400/[0.06] text-amber-300'
                      }`}
                    >
                      {analyzeResult.secret_warnings.length === 0
                        ? 'No secrets detected in repo / resume / JD.'
                        : `${analyzeResult.secret_warnings.length} secret warning(s) — all redacted before LLM calls.`}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'traces' && !analyzeResult && (
                <EmptyState
                  icon="radar"
                  title="No traces yet"
                  hint="Run an analysis to inspect token usage, latency, estimated cost, and the secret-redaction guardrail."
                />
              )}
            </div>
          </div>

          {evalError && (
            <div className="mt-4 rounded-xl border border-rose-200/60 bg-rose-50/80 p-3 text-sm text-rose-700 backdrop-blur-md animate-fade-up">
              {evalError}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}