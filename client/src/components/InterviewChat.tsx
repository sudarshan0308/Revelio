import { useState, useRef, useEffect, FormEvent } from 'react';
import { Send, Loader2, MessageCircle, CheckCircle2, Sparkles } from 'lucide-react';
import type { ClaimCitation } from '../types';
import { apiInterviewMessage } from '../api';
import { CostTraceBar } from './CostTraceBar';
import { IconBadge } from './ui';

interface InterviewChatProps {
  sessionId: string;
  onFinishEvaluate: () => Promise<void>;
  evaluating?: boolean;
}

export function InterviewChat({ sessionId, onFinishEvaluate, evaluating = false }: InterviewChatProps) {
  const [messages, setMessages] = useState<{
    role: 'user' | 'assistant';
    content: string;
    citations?: ClaimCitation[];
    turn: number;
  }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [finished, setFinished] = useState(false);
  const [traces, setTraces] = useState<Array<{
    prompt_tokens: number;
    completion_tokens: number;
    latency_ms: number;
    estimated_cost_usd: number;
    model: string;
  }>>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const firstGreetingSentRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const userText = input;
    setInput('');
    setLoading(true);

    const userMsg = { role: 'user' as const, content: userText, turn: messages.length + 1 };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const res = await apiInterviewMessage({ session_id: sessionId, message: userText });
      const assistantMsg = {
        role: 'assistant' as const,
        content: res.reply,
        citations: res.citations,
        turn: res.turn,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setTraces((prev) => [...prev, res.traces]);
      setFinished(!!res.finished);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Sorry, something went wrong. Please try again.', turn: messages.length + 1 },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!firstGreetingSentRef.current && messages.length === 0 && !loading) {
      firstGreetingSentRef.current = true;
      const starter = "I'm ready to begin. Start me off with your first question.";
      setMessages((prev) => [...prev, { role: 'user', content: starter, turn: 1 }]);
      setLoading(true);
      apiInterviewMessage({ session_id: sessionId, message: starter })
        .then((res) => {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: res.reply, citations: res.citations, turn: res.turn },
          ]);
          setTraces((prev) => [...prev, res.traces]);
          setFinished(!!res.finished);
        })
        .catch(() => {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: 'Sorry, something went wrong starting the interview.', turn: 1 },
          ]);
        })
        .finally(() => setLoading(false));
    }
  }, [sessionId, messages, loading]);

  return (
    <div className="glass flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-200/60 p-4 bg-white/60 backdrop-blur-sm">
        <IconBadge tone="cyan">
          <MessageCircle className="w-4 h-4" />
        </IconBadge>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">2. Mock Interview</h3>
          <p className="text-[11px] text-slate-600">Adaptive, repo-grounded questions</p>
        </div>
        {finished && (
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Complete
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-slate-600 text-sm mt-10">
            Interview starts after you analyze a repo. Answer one question at a time.
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[88%] rounded-2xl p-3.5 animate-fade-up ${
              m.role === 'user'
                ? 'ml-auto bg-gradient-to-br from-indigo-500/90 to-cyan-400/90 text-white border border-indigo-400/40 shadow-glow-indigo'
                : 'mr-auto bg-white text-slate-900 border border-slate-200/80 shadow-sm'
            }`}
          >
            {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
              <div className="mb-2 flex gap-1.5 flex-wrap">
                {m.citations.slice(0, 3).map((c) => (
                  <span
                    key={c.file_path + (c.start_line ?? 0)}
                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border border-cyan-200 bg-cyan-50 text-cyan-700 font-mono"
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {c.file_path}:{c.start_line ?? '?'}
                  </span>
                ))}
              </div>
            )}
            <div className="text-sm leading-relaxed whitespace-pre-wrap">{m.content}</div>
            <div className="text-[10px] text-slate-500/80 mt-1.5">
              {m.role === 'user' ? 'You' : 'Interviewer'} • turn {m.turn}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-slate-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-400" /> Interviewer is thinking…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-white/10 p-3 bg-white/[0.015]">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your answer…"
            disabled={loading || finished}
            className="field flex-1 p-2.5 text-sm disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || finished || !input.trim()}
            className="cta-gradient px-4 flex items-center gap-1.5 rounded-xl text-white font-semibold text-sm shadow-glow-cta transition-all disabled:opacity-40 disabled:shadow-none disabled:transform-none"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>

        <button
          type="button"
          onClick={onFinishEvaluate}
          disabled={evaluating}
          className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold text-sm hover:bg-emerald-100 disabled:opacity-50 transition"
        >
          <CheckCircle2 className="w-4 h-4" />
          {evaluating ? 'Evaluating…' : 'Finish & Evaluate'}
        </button>
      </div>

      <CostTraceBar traces={traces} label="Interview traces" />
    </div>
  );
}