import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import type { BrowseDirectoryItem, BrowseResult, CreatePostPayload, SavePostPayload } from '../shared/types.js';
import {
  expandUserPath,
  getWorkspaceConfig,
  setContentDirectory,
} from './config.js';
import {
  assertSafeAssetFilename,
  createPost,
  deleteAsset,
  deletePost,
  duplicatePost,
  EXT_TO_MIME,
  HttpError,
  listAssets,
  listPosts,
  readPost,
  renamePost,
  saveAsset,
  savePost,
  seedWelcomePostIfNeeded,
} from './posts.js';

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.use(express.json({ limit: '5mb' }));

  const asyncHandler =
    (
      fn: (
        req: express.Request,
        res: express.Response,
        next: express.NextFunction
      ) => Promise<void>
    ) =>
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Workspace configuration
  router.get(
    '/config',
    asyncHandler(async (_req, res) => {
      const cfg = await getWorkspaceConfig();
      await seedWelcomePostIfNeeded(cfg.contentDir, cfg.seededDefaultDir);
      res.json({
        contentDir: cfg.contentDir,
        assetsDir: cfg.assetsDir,
        defaultContentDir: cfg.defaultContentDir,
        recentDirs: cfg.recentDirs,
      });
    })
  );

  router.put(
    '/config',
    asyncHandler(async (req, res) => {
      const { contentDir, createIfMissing } = req.body as {
        contentDir?: string;
        createIfMissing?: boolean;
      };
      if (!contentDir || typeof contentDir !== 'string' || !contentDir.trim()) {
        throw new HttpError(400, 'contentDir is required');
      }
      try {
        const updated = await setContentDirectory(contentDir, Boolean(createIfMissing));
        res.json(updated);
      } catch (err) {
        throw new HttpError(400, err instanceof Error ? err.message : 'Unable to switch folder');
      }
    })
  );

  // Local directory browser for Folder Switcher modal
  router.get(
    '/fs/browse',
    asyncHandler(async (req, res) => {
      const requested = typeof req.query.path === 'string' ? req.query.path : '';
      const cfg = await getWorkspaceConfig();
      const targetPath = requested.trim() ? expandUserPath(requested) : cfg.contentDir;

      const stat = await fs.stat(targetPath).catch(() => null);
      if (!stat || !stat.isDirectory()) {
        throw new HttpError(404, `Directory not found: ${targetPath}`);
      }

      const entries = await fs.readdir(targetPath, { withFileTypes: true }).catch(() => []);
      const directories: BrowseDirectoryItem[] = [];

      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const childPath = path.join(targetPath, entry.name);
        let hasMarkdown = false;
        try {
          const childEntries = await fs.readdir(childPath);
          hasMarkdown = childEntries.some((n) => /\.(md|markdown)$/i.test(n));
        } catch {
          hasMarkdown = false;
        }
        directories.push({
          name: entry.name,
          path: childPath,
          hasMarkdown,
        });
      }

      directories.sort((a, b) => a.name.localeCompare(b.name));

      const parent = path.dirname(targetPath);
      const result: BrowseResult = {
        currentPath: targetPath,
        parentPath: parent !== targetPath ? parent : null,
        homePath: os.homedir(),
        directories,
      };
      res.json(result);
    })
  );

  router.post(
    '/fs/mkdir',
    asyncHandler(async (req, res) => {
      const { parentPath, name } = req.body as { parentPath?: string; name?: string };
      if (!parentPath || !name || !name.trim()) {
        throw new HttpError(400, 'parentPath and folder name are required');
      }
      const cleanName = name.trim();
      if (cleanName.includes('/') || cleanName.includes('\\') || cleanName === '..' || cleanName === '.') {
        throw new HttpError(400, 'Invalid folder name');
      }
      const resolvedParent = expandUserPath(parentPath);
      const newPath = path.join(resolvedParent, cleanName);
      await fs.mkdir(newPath, { recursive: true });
      res.status(201).json({ path: newPath, name: cleanName });
    })
  );

  // Posts CRUD
  router.get(
    '/posts',
    asyncHandler(async (_req, res) => {
      const cfg = await getWorkspaceConfig();
      await seedWelcomePostIfNeeded(cfg.contentDir, cfg.seededDefaultDir);
      const posts = await listPosts(cfg.contentDir);
      res.json({ posts, contentDir: cfg.contentDir });
    })
  );

  router.post(
    '/posts',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      const post = await createPost(cfg.contentDir, (req.body ?? {}) as CreatePostPayload);
      res.status(201).json({ post });
    })
  );

  router.get(
    '/posts/:filename',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      const post = await readPost(cfg.contentDir, String(req.params.filename));
      res.json({ post });
    })
  );

  router.put(
    '/posts/:filename',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      const payload = req.body as SavePostPayload;
      if (!payload || typeof payload.content !== 'string' || !payload.frontmatter) {
        throw new HttpError(400, 'frontmatter and content are required');
      }
      const post = await savePost(cfg.contentDir, String(req.params.filename), payload);
      res.json({ post });
    })
  );

  router.post(
    '/posts/:filename/rename',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      const { newName, syncSlug } = req.body as { newName?: string; syncSlug?: boolean };
      if (!newName || typeof newName !== 'string' || !newName.trim()) {
        throw new HttpError(400, 'newName is required');
      }
      const post = await renamePost(
        cfg.contentDir,
        String(req.params.filename),
        newName,
        syncSlug !== false
      );
      res.json({ post });
    })
  );

  router.post(
    '/posts/:filename/duplicate',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      const post = await duplicatePost(cfg.contentDir, String(req.params.filename));
      res.status(201).json({ post });
    })
  );

  router.delete(
    '/posts/:filename',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      await deletePost(cfg.contentDir, String(req.params.filename));
      res.json({ deleted: true });
    })
  );

  // Local image assets
  router.get(
    '/assets',
    asyncHandler(async (_req, res) => {
      const cfg = await getWorkspaceConfig();
      const assets = await listAssets(cfg.contentDir);
      res.json({ assets });
    })
  );

  router.post(
    '/assets',
    express.raw({ type: 'image/*', limit: '25mb' }),
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new HttpError(400, 'Empty image upload payload');
      }
      const contentType = req.header('content-type') || 'application/octet-stream';
      const rawFilename = req.header('x-filename')
        ? decodeURIComponent(req.header('x-filename') as string)
        : undefined;
      const slugHint = req.header('x-slug-hint')
        ? decodeURIComponent(req.header('x-slug-hint') as string)
        : undefined;

      const asset = await saveAsset(cfg.contentDir, req.body, contentType, rawFilename, slugHint);
      res.status(201).json({ asset });
    })
  );

  router.get(
    '/assets/:filename',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      const safeName = assertSafeAssetFilename(String(req.params.filename));
      const fullPath = path.join(cfg.contentDir, 'assets', safeName);
      const ext = path.extname(safeName).toLowerCase();
      const mime = EXT_TO_MIME[ext] || 'application/octet-stream';

      try {
        const buffer = await fs.readFile(fullPath);
        res.setHeader('Content-Type', mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
        res.setHeader('Cache-Control', 'no-cache');
        res.send(buffer);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'ENOENT') {
          throw new HttpError(404, `Asset not found: ${safeName}`);
        }
        throw err;
      }
    })
  );

  router.delete(
    '/assets/:filename',
    asyncHandler(async (req, res) => {
      const cfg = await getWorkspaceConfig();
      await deleteAsset(cfg.contentDir, String(req.params.filename));
      res.json({ deleted: true });
    })
  );

  // Error middleware
  router.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof HttpError) {
        res.status(err.status).json({
          error: err.message,
          ...(err.details ? { details: err.details } : {}),
        });
        return;
      }
      console.error('[Folio API error]', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  );

  return router;
}
