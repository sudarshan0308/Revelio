import express, { Request, Response } from 'express';
import cors from 'cors';
import { handleAnalyze } from './analyze';
import { handleInterviewMessage } from './interview';
import { handleInterviewEvaluate } from './evaluate';
import { getStore } from './store';
import { env } from './config';
import { extractPdfText, isPdf } from './pdf';

export function buildApp() {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'revelio-server', llm: Boolean(env.openRouterApiKey || env.openAiApiKey) });
  });

  app.post('/api/analyze', handleAnalyze);
  app.post('/api/interview/message', handleInterviewMessage);
  app.post('/api/interview/evaluate', handleInterviewEvaluate);

  // Extract plain text from an uploaded resume file (.txt / .md / .pdf).
  // The client sends { filename, content_base64 } as JSON so no multipart
  // dependency is required.
  app.post('/api/upload/resume', async (req: Request, res: Response) => {
    try {
      const { filename, content_base64 } = req.body || {};
      if (typeof filename !== 'string' || typeof content_base64 !== 'string') {
        res.status(400).json({ error: 'filename and content_base64 are required' });
        return;
      }
      const buffer = Buffer.from(content_base64, 'base64');

      if (isPdf(filename)) {
        const text = await extractPdfText(buffer);
        if (!text.trim()) {
          res.status(422).json({ error: 'Could not extract text from PDF' });
          return;
        }
        res.json({ filename, text });
        return;
      }

      // .txt / .md / anything else -> decode as UTF-8 text.
      const text = buffer.toString('utf8');
      res.json({ filename, text });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Upload failed' });
    }
  });

  app.get('/api/sessions/:id', async (req: Request, res: Response) => {
    try {
      const store = await getStore();
      const session = await store.get(req.params.id);
      if (!session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }
      res.json({ session });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to load session' });
    }
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: any, _req: Request, res: Response, _next: Function) => {
    console.error(err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}