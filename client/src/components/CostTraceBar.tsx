'use client';

import { Activity, Cpu, DollarSign, RefreshCw } from 'lucide-react';
import type { TurnTrace } from '../types';

interface CostTraceBarProps {
  traces: TurnTrace[];
  label?: string;
  subtitle?: string;
}

export function CostTraceBar({ traces, label = 'Trace', subtitle }: CostTraceBarProps) {
  const last = traces[traces.length - 1];
  const totalCost = traces.reduce((sum, t) => sum + t.estimated_cost_usd, 0);
  const totalLatency = traces.reduce((sum, t) => sum + t.latency_ms, 0);
  const totalPrompt = traces.reduce((sum, t) => sum + t.prompt_tokens, 0);
  const totalCompletion = traces.reduce((sum, t) => sum + t.completion_tokens, 0);

  const metrics = [
    { label: 'Prompt tokens', value: totalPrompt.toString(), tone: 'text-slate-700' },
    { label: 'Completion tokens', value: totalCompletion.toString(), tone: 'text-slate-700' },
    { label: 'Latency', value: `${totalLatency} ms`, tone: 'text-cyan-600' },
    { label: 'Est. cost', value: `$${totalCost.toFixed(6)}`, tone: 'text-emerald-600' },
  ];

  return (
    <div className="glass-subtle p-4">
      <div className="flex items-center gap-2 mb-1">
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-cyan-200 bg-cyan-50">
          <Activity className="w-3.5 h-3.5 text-cyan-600" />
        </span>
        <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
        <span className="ml-auto text-[11px] text-slate-600">{traces.length} turn(s)</span>
        <button
          onClick={() => window.dispatchEvent(new Event('trace:refresh'))}
          className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 transition-colors"
        >
          <RefreshCw className="w-3 h-3" /> refresh
        </button>
      </div>
      {subtitle && <p className="text-[11px] text-slate-600 leading-relaxed mb-3">{subtitle}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-lg border border-slate-200/70 bg-white/80 px-3 py-2 shadow-sm backdrop-blur-sm"
          >
            <div className="text-slate-500 uppercase tracking-wider text-[10px] mb-1">{m.label}</div>
            <div className={`font-mono font-semibold ${m.tone}`}>{m.value}</div>
          </div>
        ))}
      </div>

      {last && (
        <div className="mt-3 border-t border-slate-200/60 pt-3">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1.5">
            <span className="text-slate-500">Last model</span>
            <span className="font-mono text-slate-700">{last.model}</span>
          </div>
          <div className="flex gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-emerald-500" /> {last.estimated_cost_usd.toFixed(6)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Cpu className="w-3 h-3 text-cyan-500" /> {last.latency_ms} ms
            </span>
          </div>
        </div>
      )}
    </div>
  );
}