import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AssetInfo,
  CreatePostPayload,
  PostDocument,
  PostFrontmatter,
  PostSummary,
  SavePostPayload,
} from '../shared/types.js';
import {
  computeMarkdownStats,
  extractLocalAssets,
  parseMarkdownFile,
  serializeMarkdownFile,
  slugify,
  todayIsoDate,
} from './markdown.js';
import { ensureDirectoryExists, getDefaultContentDir, markDefaultSeeded } from './config.js';

const MARKDOWN_EXTENSIONS = new Set(['.md', '.markdown']);

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function assertSafeMarkdownFilename(filename: string): string {
  const trimmed = filename.trim();
  if (
    !trimmed ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.startsWith('.')
  ) {
    throw new HttpError(400, `Invalid markdown filename: ${filename}`);
  }
  const ext = path.extname(trimmed).toLowerCase();
  if (!MARKDOWN_EXTENSIONS.has(ext)) {
    throw new HttpError(400, `Filename must end with .md or .markdown: ${filename}`);
  }
  return trimmed;
}

export function assertSafeAssetFilename(filename: string): string {
  const trimmed = filename.trim();
  if (
    !trimmed ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.startsWith('.')
  ) {
    throw new HttpError(400, `Invalid asset filename: ${filename}`);
  }
  return trimmed;
}

function resolveInside(dir: string, filename: string): string {
  const resolvedDir = path.resolve(dir);
  const fullPath = path.resolve(resolvedDir, filename);
  if (path.dirname(fullPath) !== resolvedDir) {
    throw new HttpError(400, 'Path escapes workspace directory');
  }
  return fullPath;
}

async function atomicWriteFile(filePath: string, data: string | Buffer): Promise<void> {
  const dir = path.dirname(filePath);
  const tmpName = `.folio-tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`;
  const tmpPath = path.join(dir, tmpName);
  await fs.writeFile(tmpPath, data);
  await fs.rename(tmpPath, filePath);
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function buildPostDocument(contentDir: string, filename: string): Promise<PostDocument> {
  const safeName = assertSafeMarkdownFilename(filename);
  const filePath = resolveInside(contentDir, safeName);

  let raw: string;
  let stat: Awaited<ReturnType<typeof fs.stat>>;
  try {
    [raw, stat] = await Promise.all([fs.readFile(filePath, 'utf8'), fs.stat(filePath)]);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new HttpError(404, `Post not found: ${safeName}`);
    }
    throw err;
  }

  const fallbackDate = stat.birthtimeMs
    ? new Date(stat.birthtimeMs).toISOString().slice(0, 10)
    : todayIsoDate();

  const { frontmatter, content } = parseMarkdownFile(raw, safeName, fallbackDate);
  const { wordCount, readingTimeMinutes, excerpt } = computeMarkdownStats(
    content,
    frontmatter.description
  );

  const assetsUsed = extractLocalAssets(content);
  const missingAssets: string[] = [];
  for (const relAsset of assetsUsed) {
    const assetName = relAsset.replace(/^assets\//, '');
    if (assetName.includes('/') || assetName.includes('..')) {
      missingAssets.push(relAsset);
      continue;
    }
    const assetPath = path.join(contentDir, 'assets', assetName);
    if (!(await fileExists(assetPath))) {
      missingAssets.push(relAsset);
    }
  }

  return {
    filename: safeName,
    path: filePath,
    frontmatter,
    excerpt,
    wordCount,
    readingTimeMinutes,
    mtimeMs: stat.mtimeMs,
    createdAtMs: stat.birthtimeMs || stat.ctimeMs,
    content,
    raw,
    assetsUsed,
    missingAssets,
  };
}

export async function listPosts(contentDir: string): Promise<PostSummary[]> {
  await ensureDirectoryExists(contentDir);
  const entries = await fs.readdir(contentDir, { withFileTypes: true });
  const mdFiles = entries
    .filter(
      (entry) =>
        entry.isFile() &&
        !entry.name.startsWith('.') &&
        MARKDOWN_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
    )
    .map((entry) => entry.name);

  const summaries = await Promise.all(
    mdFiles.map(async (filename): Promise<PostSummary | null> => {
      try {
        const doc = await buildPostDocument(contentDir, filename);
        return {
          filename: doc.filename,
          path: doc.path,
          frontmatter: doc.frontmatter,
          excerpt: doc.excerpt,
          wordCount: doc.wordCount,
          readingTimeMinutes: doc.readingTimeMinutes,
          mtimeMs: doc.mtimeMs,
          createdAtMs: doc.createdAtMs,
        };
      } catch {
        return null;
      }
    })
  );

  return summaries
    .filter((item): item is PostSummary => item !== null)
    .sort((a, b) => {
      const dateCompare = b.frontmatter.date.localeCompare(a.frontmatter.date);
      if (dateCompare !== 0) return dateCompare;
      return b.mtimeMs - a.mtimeMs;
    });
}

export async function readPost(contentDir: string, filename: string): Promise<PostDocument> {
  return buildPostDocument(contentDir, filename);
}

async function generateUniqueFilename(contentDir: string, baseSlug: string): Promise<string> {
  const safeBase = slugify(baseSlug);
  let candidate = `${safeBase}.md`;
  let counter = 2;
  while (await fileExists(path.join(contentDir, candidate))) {
    candidate = `${safeBase}-${counter}.md`;
    counter += 1;
  }
  return candidate;
}

export async function createPost(
  contentDir: string,
  payload: CreatePostPayload = {}
): Promise<PostDocument> {
  await ensureDirectoryExists(contentDir);
  const title = payload.title?.trim() || 'Untitled Draft';
  const baseSlug = payload.slug?.trim()
    ? slugify(payload.slug)
    : title === 'Untitled Draft'
      ? `untitled-${todayIsoDate()}`
      : slugify(title);

  const filename = await generateUniqueFilename(contentDir, baseSlug);
  const slug = path.basename(filename, '.md');

  const frontmatter: PostFrontmatter = {
    title,
    slug,
    date: todayIsoDate(),
    status: payload.status ?? 'draft',
    tags: payload.tags ?? [],
    description: payload.description ?? '',
    extra: {},
  };

  const content = payload.content ?? '';
  const serialized = serializeMarkdownFile(frontmatter, content);
  const filePath = resolveInside(contentDir, filename);
  await atomicWriteFile(filePath, serialized);

  return buildPostDocument(contentDir, filename);
}

export async function savePost(
  contentDir: string,
  filename: string,
  payload: SavePostPayload
): Promise<PostDocument> {
  const safeName = assertSafeMarkdownFilename(filename);
  const filePath = resolveInside(contentDir, safeName);

  const existingStat = await fs.stat(filePath).catch(() => null);
  if (!existingStat) {
    throw new HttpError(404, `Post not found: ${safeName}`);
  }

  if (
    !payload.force &&
    typeof payload.expectedMtimeMs === 'number' &&
    Math.abs(existingStat.mtimeMs - payload.expectedMtimeMs) > 5
  ) {
    const diskPost = await buildPostDocument(contentDir, safeName);
    throw new HttpError(409, 'File was modified externally on disk', {
      code: 'EXTERNAL_CONFLICT',
      diskPost,
    });
  }

  const serialized = serializeMarkdownFile(payload.frontmatter, payload.content);
  await atomicWriteFile(filePath, serialized);

  return buildPostDocument(contentDir, safeName);
}

export async function renamePost(
  contentDir: string,
  filename: string,
  nextNameInput: string,
  syncSlug = true
): Promise<PostDocument> {
  const safeCurrent = assertSafeMarkdownFilename(filename);
  const currentPath = resolveInside(contentDir, safeCurrent);

  const stripped = nextNameInput.trim().replace(/\.(md|markdown)$/i, '');
  const nextSlug = slugify(stripped);
  const nextFilename = assertSafeMarkdownFilename(`${nextSlug}.md`);
  const nextPath = resolveInside(contentDir, nextFilename);

  if (safeCurrent === nextFilename) {
    return buildPostDocument(contentDir, safeCurrent);
  }

  if (await fileExists(nextPath)) {
    throw new HttpError(409, `A file named "${nextFilename}" already exists.`);
  }

  const existingDoc = await buildPostDocument(contentDir, safeCurrent);
  if (syncSlug) {
    const updatedFrontmatter: PostFrontmatter = {
      ...existingDoc.frontmatter,
      slug: nextSlug,
    };
    const serialized = serializeMarkdownFile(updatedFrontmatter, existingDoc.content);
    await atomicWriteFile(nextPath, serialized);
    await fs.unlink(currentPath);
  } else {
    await fs.rename(currentPath, nextPath);
  }

  return buildPostDocument(contentDir, nextFilename);
}

export async function duplicatePost(
  contentDir: string,
  filename: string
): Promise<PostDocument> {
  const existing = await buildPostDocument(contentDir, filename);
  const nextFilename = await generateUniqueFilename(
    contentDir,
    `${existing.frontmatter.slug}-copy`
  );
  const nextSlug = path.basename(nextFilename, '.md');

  const copyFrontmatter: PostFrontmatter = {
    ...existing.frontmatter,
    title: `${existing.frontmatter.title} (Copy)`,
    slug: nextSlug,
    date: todayIsoDate(),
    status: 'draft',
  };

  const serialized = serializeMarkdownFile(copyFrontmatter, existing.content);
  await atomicWriteFile(resolveInside(contentDir, nextFilename), serialized);
  return buildPostDocument(contentDir, nextFilename);
}

export async function deletePost(contentDir: string, filename: string): Promise<void> {
  const safeName = assertSafeMarkdownFilename(filename);
  const filePath = resolveInside(contentDir, safeName);
  try {
    await fs.unlink(filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new HttpError(404, `Post not found: ${safeName}`);
    }
    throw err;
  }
}

export async function listAssets(contentDir: string): Promise<AssetInfo[]> {
  const assetsDir = path.join(contentDir, 'assets');
  try {
    const entries = await fs.readdir(assetsDir, { withFileTypes: true });
    const items = await Promise.all(
      entries
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map(async (entry): Promise<AssetInfo> => {
          const full = path.join(assetsDir, entry.name);
          const stat = await fs.stat(full);
          return {
            filename: entry.name,
            relativePath: `assets/${entry.name}`,
            url: `/api/assets/${encodeURIComponent(entry.name)}`,
            sizeBytes: stat.size,
            mtimeMs: stat.mtimeMs,
          };
        })
    );
    return items.sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch {
    return [];
  }
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
};

export const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
};

export async function saveAsset(
  contentDir: string,
  buffer: Buffer,
  contentType: string,
  originalName?: string,
  slugHint?: string
): Promise<AssetInfo> {
  const normalizedMime = contentType.split(';')[0].trim().toLowerCase();
  const inferredExt = MIME_TO_EXT[normalizedMime];
  if (!inferredExt) {
    throw new HttpError(
      400,
      `Unsupported image format (${normalizedMime || 'unknown'}). Use PNG, JPG, WebP, GIF, AVIF, or SVG.`
    );
  }

  const assetsDir = path.join(contentDir, 'assets');
  await ensureDirectoryExists(assetsDir);

  const rawStem = originalName
    ? path.basename(originalName, path.extname(originalName))
    : '';
  const isGenericPasteName = !rawStem || /^image$|^screenshot|^paste/i.test(rawStem);
  const basePrefix = isGenericPasteName
    ? `${slugify(slugHint || 'image')}-${Date.now().toString(36)}`
    : slugify(rawStem);

  let filename = `${basePrefix}${inferredExt}`;
  let counter = 2;
  while (await fileExists(path.join(assetsDir, filename))) {
    filename = `${basePrefix}-${counter}${inferredExt}`;
    counter += 1;
  }

  const safeName = assertSafeAssetFilename(filename);
  const fullPath = resolveInside(assetsDir, safeName);
  await atomicWriteFile(fullPath, buffer);
  const stat = await fs.stat(fullPath);

  return {
    filename: safeName,
    relativePath: `assets/${safeName}`,
    url: `/api/assets/${encodeURIComponent(safeName)}`,
    sizeBytes: stat.size,
    mtimeMs: stat.mtimeMs,
  };
}

export async function deleteAsset(contentDir: string, filename: string): Promise<void> {
  const safeName = assertSafeAssetFilename(filename);
  const assetsDir = path.join(contentDir, 'assets');
  const fullPath = resolveInside(assetsDir, safeName);
  try {
    await fs.unlink(fullPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new HttpError(404, `Asset not found: ${safeName}`);
    }
    throw err;
  }
}

export async function seedWelcomePostIfNeeded(
  contentDir: string,
  alreadySeeded: boolean
): Promise<void> {
  if (alreadySeeded) return;
  if (path.resolve(contentDir) !== path.resolve(getDefaultContentDir())) return;

  const existing = await listPosts(contentDir);
  if (existing.length > 0) {
    await markDefaultSeeded();
    return;
  }

  const welcomeBody = `Welcome to **Folio** — a quiet, local-first Markdown studio built for long-form writing on your Mac.

Every word you write here is saved directly to disk as a clean \`.md\` file with standard YAML frontmatter, ready to plug straight into Astro, Hugo, Eleventy, Next.js, or your own custom publishing script whenever your blog pipeline is ready.

## Entering Focus Mode

When you want zero visual noise, try these habits:

- Press **⌘⇧F** to enter *Zen Focus Mode* — sidebars tuck away, and the subtle top and bottom bars dissolve while you type.
- Press **⌘⇧E** to toggle *Focus Dimming*, keeping only your active paragraph (or sentence) illuminated.
- Press **⌥⌘T** for *Typewriter Mode*, keeping the line you are writing comfortably anchored near the center of the screen.
- Switch between **Write** (\`⌥⌘1\`), **Split** (\`⌥⌘2\`), and **Preview** (\`⌥⌘3\`) whenever you want to check typography and layout.

> Good writing happens when the interface steps out of the way and lets one thought lead naturally to the next.

## Pipeline-Ready Metadata

Open the **Post Metadata** inspector (\`⌘;\`) to manage your YAML frontmatter: \`title\`, \`slug\`, \`date\`, \`status\` (\`draft\`, \`ready\`, or \`published\`), \`tags\`, \`description\`, and any custom fields your blog generator expects.

You can also paste or drag images straight into this editor — they are saved cleanly inside your folder's \`assets/\` directory with relative Markdown links.

\`\`\`bash
# Example future publishing hook
ls -la ./posts
\`\`\`

When you're ready to start your first real piece, press **⌥⌘N** for a fresh sheet of paper, or click the folder path at the bottom of the sidebar to point Folio at any directory on your Mac.
`;

  await createPost(contentDir, {
    title: 'A Quiet Place to Write',
    slug: 'welcome-to-folio',
    status: 'draft',
    tags: ['writing', 'workflow'],
    description:
      'A quick orientation to Folio’s focus mode, typography controls, and local YAML-frontmatter Markdown files.',
    content: welcomeBody,
  });

  await markDefaultSeeded();
}
