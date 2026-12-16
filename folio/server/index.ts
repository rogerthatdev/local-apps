import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createApiRouter } from './api.js';
import { getWorkspaceConfig } from './config.js';
import { seedWelcomePostIfNeeded } from './posts.js';

const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '127.0.0.1';
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Ensure workspace folder exists and seed welcome post on first launch
  const cfg = await getWorkspaceConfig();
  await seedWelcomePostIfNeeded(cfg.contentDir, cfg.seededDefaultDir);

  app.use('/api', createApiRouter());

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.get('/{*splat}', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let template = await fs.readFile(templatePath, 'utf8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log('');
    console.log(`  Folio — Focus Markdown Studio`);
    console.log(`  Local URL:      http://localhost:${PORT}`);
    console.log(`  Content folder: ${cfg.contentDir}`);
    console.log('');
  });
}

startServer().catch((err) => {
  console.error('Failed to start Folio server:', err);
  process.exit(1);
});
