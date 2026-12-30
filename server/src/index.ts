import { buildApp } from './routes';
import { env } from './config';

const app = buildApp();

app.listen(env.port, () => {
  console.log(`Revelio server listening on http://localhost:${env.port}`);
  console.log(`LLM enabled: ${Boolean(env.openRouterApiKey || env.openAiApiKey)}`);
  console.log(`Store: ${env.useInMemoryStore ? 'in-memory' : 'postgresql'}`);
});
