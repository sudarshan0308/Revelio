import type { ReactNode } from 'react';
import { Sparkles, Wand2 } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Status pill — shows whether a live LLM or the deterministic        */
/* fallback engine is active.                                         */
/* ------------------------------------------------------------------ */

interface StatusPillProps {
  live: boolean;
}

export function StatusPill({ live }: StatusPillProps) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md ${
        live
          ? 'border-emerald-200 bg-emerald-50/90 text-emerald-700'
          : 'border-indigo-200 bg-indigo-50/90 text-indigo-700'
      }`}
    >
      <span className="relative flex h-2 w-2">
        <span
          className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
            live ? 'bg-emerald-400' : 'bg-indigo-400'
          }`}
        />
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            live ? 'bg-emerald-400' : 'bg-indigo-400'
          }`}
        />
      </span>
      {live ? 'Live LLM' : 'Deterministic Fallback'}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section icon badge                                                 */
/* ------------------------------------------------------------------ */

interface IconBadgeProps {
  children: ReactNode;
  tone?: 'indigo' | 'emerald' | 'cyan' | 'amber' | 'rose';
}

const TONE_CLASSES: Record<NonNullable<IconBadgeProps['tone']>, string> = {
  indigo: 'bg-indigo-50/80 border-indigo-200 text-indigo-600',
  emerald: 'bg-emerald-50/80 border-emerald-200 text-emerald-600',
  cyan: 'bg-cyan-50/80 border-cyan-200 text-cyan-600',
  amber: 'bg-amber-50/80 border-amber-200 text-amber-600',
  rose: 'bg-rose-50/80 border-rose-200 text-rose-600',
};

export function IconBadge({ children, tone = 'indigo' }: IconBadgeProps) {
  return (
    <span
      className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Empty-state radar / wand-scan illustration                         */
/* ------------------------------------------------------------------ */

interface EmptyStateProps {
  title: string;
  hint?: string;
  icon?: 'radar' | 'wand';
}

export function EmptyState({ title, hint, icon = 'radar' }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 animate-fade-up">
      <div className="relative w-28 h-28 mb-5">
        {/* Concentric scan rings */}
        <span className="absolute inset-0 rounded-full border border-indigo-300/45" />
        <span className="absolute inset-3 rounded-full border border-indigo-200/40" />
        <span className="absolute inset-6 rounded-full border border-cyan-200/40" />
        {/* Rotating sweep */}
        <span className="absolute inset-0 rounded-full animate-radar-spin origin-center">
          <span
            className="absolute left-1/2 top-0 -translate-x-1/2 w-16 h-16 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(99,102,241,0.35), rgba(34,211,238,0.08) 55%, transparent 75%)',
              filter: 'blur(4px)',
            }}
          />
        </span>
        {/* Core icon */}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex items-center justify-center w-11 h-11 rounded-full bg-white border border-slate-200 shadow-glow-indigo">
            {icon === 'radar' ? (
              <Sparkles className="w-5 h-5 text-indigo-400" />
            ) : (
              <Wand2 className="w-5 h-5 text-cyan-400" />
            )}
          </span>
        </span>
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {hint && <p className="text-xs text-slate-600 mt-1.5 max-w-xs leading-relaxed">{hint}</p>}
    </div>
  );
}