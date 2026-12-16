import yaml from 'js-yaml';
import path from 'node:path';
import type { PostFrontmatter, PostStatus } from '../shared/types.js';

const KNOWN_KEYS = new Set([
  'title',
  'slug',
  'date',
  'updated',
  'status',
  'tags',
  'description',
]);

const VALID_STATUSES = new Set<PostStatus>(['draft', 'ready', 'published']);

const FRONTMATTER_REGEX = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;
const EMPTY_FRONTMATTER_REGEX = /^---[ \t]*\n---[ \t]*(?:\n|$)/;

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function slugify(input: string): string {
  const cleaned = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return cleaned || 'untitled';
}

function normalizeDateString(value: unknown, fallback: string): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return trimmed;
  }
  return fallback;
}

function normalizeStatus(data: Record<string, unknown>): PostStatus {
  const rawStatus = typeof data.status === 'string' ? data.status.toLowerCase().trim() : '';
  if (VALID_STATUSES.has(rawStatus as PostStatus)) {
    return rawStatus as PostStatus;
  }
  if (typeof data.draft === 'boolean') {
    return data.draft ? 'draft' : 'ready';
  }
  return 'draft';
}

function normalizeTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return Array.from(
      new Set(
        value
          .map((item) => String(item).trim())
          .filter(Boolean)
      )
    );
  }
  if (typeof value === 'string' && value.trim()) {
    return Array.from(
      new Set(
        value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
  }
  return [];
}

function inferTitleFromBodyOrFilename(content: string, filename: string): string {
  const headingMatch = content.match(/^\s*#\s+(.+?)\s*$/m);
  if (headingMatch?.[1]) {
    return headingMatch[1].trim();
  }
  const stem = path.basename(filename, path.extname(filename));
  return stem
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function parseMarkdownFile(
  raw: string,
  filename: string,
  fallbackDate?: string
): { frontmatter: PostFrontmatter; content: string } {
  const normalizedRaw = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

  let parsedData: Record<string, unknown> = {};
  let body = normalizedRaw;

  const emptyMatch = normalizedRaw.match(EMPTY_FRONTMATTER_REGEX);
  if (emptyMatch) {
    body = normalizedRaw.slice(emptyMatch[0].length).replace(/^\n+/, '');
  } else {
    const match = normalizedRaw.match(FRONTMATTER_REGEX);
    if (match) {
      try {
        const loaded = yaml.load(match[1], { schema: yaml.JSON_SCHEMA });
        if (loaded && typeof loaded === 'object' && !Array.isArray(loaded)) {
          parsedData = loaded as Record<string, unknown>;
          body = normalizedRaw.slice(match[0].length).replace(/^\n+/, '');
        }
      } catch {
        // Keep full text intact if YAML frontmatter is malformed.
        parsedData = {};
        body = normalizedRaw;
      }
    }
  }

  const stem = path.basename(filename, path.extname(filename));
  const title =
    typeof parsedData.title === 'string' && parsedData.title.trim()
      ? parsedData.title.trim()
      : inferTitleFromBodyOrFilename(body, filename);

  const slug =
    typeof parsedData.slug === 'string' && parsedData.slug.trim()
      ? slugify(parsedData.slug)
      : slugify(stem);

  const date = normalizeDateString(parsedData.date, fallbackDate ?? todayIsoDate());
  const updated = parsedData.updated
    ? normalizeDateString(parsedData.updated, '')
    : undefined;

  const status = normalizeStatus(parsedData);
  const tags = normalizeTags(parsedData.tags);
  const description =
    typeof parsedData.description === 'string' ? parsedData.description.trim() : '';

  const extra: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(parsedData)) {
    if (!KNOWN_KEYS.has(key) && val !== undefined) {
      extra[key] = val;
    }
  }

  return {
    frontmatter: {
      title,
      slug,
      date,
      ...(updated ? { updated } : {}),
      status,
      tags,
      description,
      extra,
    },
    content: body,
  };
}

export function serializeMarkdownFile(
  frontmatter: PostFrontmatter,
  content: string
): string {
  const ordered: Record<string, unknown> = {
    title: frontmatter.title ?? '',
    slug: slugify(frontmatter.slug || frontmatter.title || 'untitled'),
    date: frontmatter.date || todayIsoDate(),
  };

  if (frontmatter.updated && frontmatter.updated.trim()) {
    ordered.updated = frontmatter.updated.trim();
  }

  ordered.status = VALID_STATUSES.has(frontmatter.status) ? frontmatter.status : 'draft';
  ordered.tags = Array.isArray(frontmatter.tags)
    ? frontmatter.tags.map((t) => t.trim()).filter(Boolean)
    : [];
  ordered.description = frontmatter.description ?? '';

  if (frontmatter.extra && typeof frontmatter.extra === 'object') {
    for (const [key, val] of Object.entries(frontmatter.extra)) {
      if (!KNOWN_KEYS.has(key) && val !== undefined) {
        ordered[key] = val;
      }
    }
  }

  const yamlBlock = yaml
    .dump(ordered, {
      lineWidth: 100,
      noRefs: true,
      quotingType: '"',
      forceQuotes: false,
    })
    .trimEnd();

  const normalizedBody = content.replace(/\r\n/g, '\n').replace(/^\n+/, '');
  if (!normalizedBody) {
    return `---\n${yamlBlock}\n---\n`;
  }
  const trailingNewlineBody = normalizedBody.endsWith('\n')
    ? normalizedBody
    : `${normalizedBody}\n`;

  return `---\n${yamlBlock}\n---\n\n${trailingNewlineBody}`;
}

export function stripMarkdownForPreview(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeMarkdownStats(content: string, description: string): {
  wordCount: number;
  readingTimeMinutes: number;
  excerpt: string;
} {
  const plain = stripMarkdownForPreview(content);
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const readingTimeMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 230));
  const excerptSource = description.trim() || plain;
  const excerpt =
    excerptSource.length > 150
      ? `${excerptSource.slice(0, 147).trimEnd()}…`
      : excerptSource;

  return { wordCount: words, readingTimeMinutes, excerpt };
}

export function extractLocalAssets(content: string): string[] {
  const found = new Set<string>();
  const mdImageRegex = /!\[[^\]]*\]\(\s*(?:\.\/)?(assets\/[^)\s"']+)(?:\s+["'][^"']*["'])?\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = mdImageRegex.exec(content)) !== null) {
    if (match[1]) {
      found.add(match[1]);
    }
  }
  const htmlImgRegex = /<img[^>]+src=["'](?:\.\/)?(assets\/[^"']+)["']/gi;
  while ((match = htmlImgRegex.exec(content)) !== null) {
    if (match[1]) {
      found.add(match[1]);
    }
  }
  return Array.from(found);
}
