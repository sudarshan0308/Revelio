import { Request, Response } from 'express';
import { z } from 'zod';
import { getStore } from './store';
import { llm } from './llm';

const EvaluateRequestSchema = z.object({
  session_id: z.string(),
});

export async function handleInterviewEvaluate(req: Request, res: Response): Promise<void> {
  try {
    const parsed = EvaluateRequestSchema.parse(req.body);
    const { session_id } = parsed;

    const store = await getStore();
    const session = await store.get(session_id);
    if (!session) {
      res.status(404).json({ error: 'Session not found. Run /api/analyze first.' });
      return;
    }

    const { scorecard, trace } = await llm.evaluateSession({
      messages: session.messages,
      mismatch_report: session.mismatch_report,
      weak_areas: session.weak_areas,
      jd: session.jd,
      resume: session.resume,
    });

    const finalScorecard = {
      ...scorecard,
      traces: trace,
    };

    // Persist scorecard + traces on the session
    const updated = await store.update(session_id, {
      scorecard: finalScorecard,
      weak_areas: finalScorecard.weak_areas,
      current_turn: session.messages.length,
    });
    if (!updated) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    res.json({
      session_id: updated.id,
      scorecard: finalScorecard,
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Evaluate failed' });
  }
}