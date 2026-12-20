// Local dev / self-hosted server: serves /api and (after `npm run build`) the built site.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { handleAnalyse, health } from './handler';

const app = express();
app.use(express.json({ limit: '64kb' }));
app.disable('x-powered-by');

app.get('/api/health', (_req, res) => res.json(health(process.env)));
app.post('/api/analyse', async (req, res) => {
  const out = await handleAnalyse(req.body, req.ip ?? 'local', process.env);
  res.setHeader('Cache-Control', 'no-store');
  res.status(out.status).json(out.json);
});

const dist = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => console.log(`BriefReady API on http://localhost:${port}  (AI ${health(process.env).ai ? 'on' : 'off - basic mode'})`));
