'use client';

import { CheckCircle2, AlertTriangle, ShieldAlert, ShieldCheck, FileCode2 } from 'lucide-react';
import type { MismatchReport, SecretWarning } from '../types';

interface MismatchCitationsProps {
  report: MismatchReport;
  secretWarnings: SecretWarning[];
}

// Severity is derived from the claim's reason text and suggestion presence.
function severityOf(reason: string, suggestedFix: string | null): {
  label: string;
  pill: string;
  dot: string;
  bar: string;
} {
  const r = reason.toLowerCase();
  const severe = /no evidence|missing|not found/.test(r) || suggestedFix === null;
  if (severe) {
    return {
      label: 'missing',
      pill: 'border-rose-200 bg-rose-50 text-rose-700',
      dot: 'bg-rose-400',
      bar: 'bg-rose-500/50',
    };
  }
  return {
    label: 'weak',
    pill: 'border-amber-200 bg-amber-50 text-amber-700',
    dot: 'bg-amber-400',
    bar: 'bg-amber-500/50',
  };
}

export function MismatchCitations({ report, secretWarnings }: MismatchCitationsProps) {
  return (
    <div className="space-y-4 animate-tab-in">
      {/* Matched claims — emerald/teal accent */}
      <div className="glass p-5 border-emerald-200/50">
        <div className="flex items-center gap-3 mb-4">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-emerald-200 bg-emerald-50">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </span>
          <h3 className="text-sm font-semibold text-slate-900">Matched claims</h3>
          <span className="ml-auto text-[11px] font-mono text-emerald-600">
            {report.matched_claims.length} verified
          </span>
        </div>
        {report.matched_claims.length === 0 ? (
          <p className="text-xs text-slate-600">No claims matched against repository evidence.</p>
        ) : (
          <div className="space-y-3">
            {report.matched_claims.map((claim, i) => (
              <div
                key={i}
                className="rounded-xl border border-emerald-100/70 bg-emerald-50/60 p-3.5 transition-colors hover:border-emerald-200 hover:bg-emerald-100/80"
              >
                <div className="flex justify-between items-start gap-3 mb-1.5">
                  <span className="text-sm font-semibold text-emerald-700">{claim.claim}</span>
                  <span className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 border border-emerald-200 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> matched
                  </span>
                </div>
                <p className="text-xs text-slate-600 mb-2.5">{claim.evidence}</p>
                {claim.citations.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {claim.citations.map((c) => (
                      <span
                        key={c.file_path + (c.start_line ?? 0)}
                        className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border border-teal-200 bg-teal-50 text-teal-700 font-mono"
                      >
                        <FileCode2 className="w-2.5 h-2.5" />
                        {c.file_path}:{c.start_line ?? '?'}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Missing / weak claims — amber/rose accents + severity */}
      <div className="glass p-5 border-amber-200/50">
        <div className="flex items-center gap-3 mb-4">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-amber-200 bg-amber-50">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </span>
          <h3 className="text-sm font-semibold text-slate-900">Missing / weak claims</h3>
          <span className="ml-auto text-[11px] font-mono text-amber-600">
            {report.missing_or_weak_claims.length} gap(s)
          </span>
        </div>
        {report.missing_or_weak_claims.length === 0 ? (
          <p className="text-xs text-emerald-600">All claims have supporting evidence in the repo.</p>
        ) : (
          <div className="space-y-3">
            {report.missing_or_weak_claims.map((claim, i) => {
              const sev = severityOf(claim.reason, claim.suggested_fix);
              return (
                <div
                  key={i}
                  className="relative rounded-xl border border-rose-100/60 bg-rose-50/50 p-3.5 pl-4 overflow-hidden transition-colors hover:border-amber-200"
                >
                  <span className={`absolute left-0 top-0 bottom-0 w-1 ${sev.bar}`} />
                  <div className="flex justify-between items-start gap-3 mb-1.5">
                    <span className="text-sm font-semibold text-amber-700">{claim.claim}</span>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-semibold border px-2 py-0.5 rounded-full ${sev.pill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${sev.dot}`} /> {sev.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mb-1.5">{claim.reason}</p>
                  {claim.suggested_fix && (
                    <p className="text-xs text-slate-700 italic border-l-2 border-slate-200/60 pl-2.5">
                      Suggested fix: {claim.suggested_fix}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Secret guardrail */}
      {secretWarnings.length > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 backdrop-blur-md">
          <h3 className="text-sm font-semibold text-rose-800 mb-2.5 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" /> Secret warnings (redacted)
          </h3>
          <ul className="text-xs text-slate-700 space-y-1.5">
            {secretWarnings.map((w, i) => (
              <li
                key={i}
                className="flex justify-between items-center rounded-lg bg-slate-100/60 px-2.5 py-1.5"
              >
                <span className="font-medium text-rose-700">{w.type}</span>
                <span className="font-mono text-[10px] text-slate-500">
                  {w.file_path ?? 'resume/jd'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-emerald-200 bg-emerald-50">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-emerald-700">No secrets detected</h3>
            <p className="text-[11px] text-slate-600">
              Any API keys, tokens, or credentials are auto-redacted before LLM calls.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}