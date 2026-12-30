import { Request, Response } from 'express';
import { z } from 'zod';
import { getStore } from './store';
import { llm } from './llm';
import type { InterviewMessage, TurnTrace } from './types';

const MessageRequestSchema = z.object({
  session_id: z.string(),
  message: z.string().min(1, 'Message is required'),
});

interface InterviewMessageResponse {
  session_id: string;
  reply: string;
  citations?: Array<{
    file_path: string;
    start_line: number | null;
    end_line: number | null;
    snippet: string;
  }>;
  turn: number;
  finished: boolean;
  traces: TurnTrace;
}

export async function handleInterviewMessage(req: Request, res: Response): Promise<void> {
  try {
    const parsed = MessageRequestSchema.parse(req.body);
    const { session_id, message } = parsed;

    const store = await getStore();
    const session = await store.get(session_id);
    if (!session) {
      res.status(404).json({ error: 'Session not found. Run /api/analyze first.' });
      return;
    }

    // Append user message
    const userMessage: InterviewMessage = {
      role: 'user',
      content: message,
      turn: session.current_turn + 1,
    };
    const updated = await store.update(session_id, {
      messages: [...session.messages, userMessage],
    });
    if (!updated) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    // Run interview turn (LLM or fallback)
    const { reply, citations, trace, finished } = await llm.interviewTurn(
      { ...updated, messages: [...updated.messages, userMessage] },
      message
    );

    const assistantTurn =
      (updated.messages.filter((m) => m.role === 'assistant').length || 0) + 1;
    const assistantMessage: InterviewMessage = {
      role: 'assistant',
      content: reply,
      citations,
      turn: assistantTurn,
    };

    // Track weak areas: if the answer looked shallow, mark a weak area
    const weakAreas = [...(updated.weak_areas || [])];
    const shallow =
      message.trim().length < 40 || /^(yes|no|kinda|sort of|maybe)\b/i.test(message.trim());
    if (shallow) {
      const area = 'technical_depth';
      if (!weakAreas.includes(area)) weakAreas.push(area);
    }

    const nextSession = await store.update(session_id, {
      messages: [...updated.messages, userMessage, assistantMessage],
      weak_areas: weakAreas,
      current_turn: assistantTurn,
    });

    const response: InterviewMessageResponse = {
      session_id: nextSession!.id,
      reply,
      turn: assistantTurn,
      finished,
      traces: trace,
    };
    if (citations && citations.length) response.citations = citations;

    res.json(response);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Interview message failed' });
  }
}