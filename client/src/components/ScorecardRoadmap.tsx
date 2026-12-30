import { Check, X, TrendingUp, CalendarDays } from 'lucide-react';
import type { Scorecard } from '../types';
import { IconBadge } from './ui';

interface ScorecardRoadmapProps {
  scorecard: Scorecard;
}

const FOCUS_LABELS: Record<string, string> = {
  coding: 'Coding',
  system_design: 'System Design',
  resume: 'Resume',
  interview_prep: 'Interview Prep',
  projects: 'Projects',
};

const FOCUS_COLORS: Record<string, string> = {
  coding: 'text-[#4fa3ff] bg-[#4fa3ff]/10 border-[#4fa3ff]/30',
  system_design: 'text-[#a78bfa] bg-[#a78bfa]/10 border-[#a78bfa]/30',
  resume: 'text-[#4ade80] bg-[#4ade80]/10 border-[#4ade80]/30',
  interview_prep: 'text-[#fbbf24] bg-[#fbbf24]/10 border-[#fbbf24]/30',
  projects: 'text-[#f472b6] bg-[#f472b6]/10 border-[#f472b6]/30',
};

export function ScorecardRoadmap({ scorecard }: ScorecardRoadmapProps) {
  const {
    overall_score,
    technical_depth,
    code_to_resume_match,
    system_design,
    communication,
    strengths,
    weak_areas,
    seven_day_roadmap,
  } = scorecard;

  const categories = [
    { label: 'Technical depth', value: technical_depth },
    { label: 'Code ↔ Resume match', value: code_to_resume_match },
    { label: 'System design', value: system_design },
    { label: 'Communication', value: communication },
  ];

  return (
    <div className="space-y-5 animate-tab-in">
      {/* Overall score */}
      <div className="glass p-5 relative overflow-hidden">
        <div
          className="absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-40"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.5), transparent 70%)' }}
        />
        <div className="relative flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-600 uppercase tracking-wider font-semibold">Overall score</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className="text-5xl font-extrabold bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 bg-clip-text text-transparent"
              >
                {overall_score}
              </span>
              <span className="text-sm text-slate-600">/ 100</span>
            </div>
          </div>
          <div className="w-24 h-24 relative rounded-full border-8 border-slate-200/70">
            <svg className="absolute inset-0 w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="url(#scoreGrad)"
                strokeWidth="8"
                strokeDasharray={`${(overall_score / 100) * 251.2} 251.2`}
                className="transition-all duration-700 ease-out"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Category scores as horizontal gradient bars */}
      <div className="glass p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2.5">
          <IconBadge tone="indigo">
            <TrendingUp className="w-4 h-4" />
          </IconBadge>
          Category scores
        </h3>
        <div className="space-y-4">
          {categories.map((c) => (
            <div key={c.label}>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-600">{c.label}</span>
                <span className="font-mono text-slate-900">{c.value}/100</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-700 ease-out"
                  style={{ width: `${Math.max(0, Math.min(100, c.value))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Strengths & weak areas */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="glass p-5 border-emerald-200/40">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> Strengths
          </h3>
          {strengths.length === 0 ? (
            <p className="text-xs text-slate-600">No strengths recorded.</p>
          ) : (
            <ul className="space-y-2">
              {strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass p-5 border-amber-200/40">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> Weak areas
          </h3>
          {weak_areas.length === 0 ? (
            <p className="text-xs text-slate-600">No weak areas recorded.</p>
          ) : (
            <ul className="space-y-2">
              {weak_areas.map((w, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <X className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 7-day roadmap */}
      <div className="glass p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2.5">
          <IconBadge tone="cyan">
            <CalendarDays className="w-4 h-4" />
          </IconBadge>
          7-day roadmap
        </h3>
        <div className="space-y-3">
          {seven_day_roadmap.map((day) => (
            <div
              key={day.day}
              className="rounded-xl border border-white/10 bg-slate-950/40 p-4 transition-colors hover:border-indigo-400/25"
            >
              <div className="flex items-center gap-2.5 mb-1.5">
                <span className="flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-br from-indigo-100 to-cyan-100 border border-indigo-200 text-indigo-700 text-xs font-bold shrink-0">
                  {day.day}
                </span>
                <span className="text-sm font-semibold text-slate-900">{day.title}</span>
                <span
                  className={`ml-auto text-[10px] px-2 py-0.5 rounded-full border ${FOCUS_COLORS[day.focus] || 'text-slate-600 bg-slate-100 border-slate-200'}`}
                >
                  {FOCUS_LABELS[day.focus] || day.focus}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5 pl-9">{day.task}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}