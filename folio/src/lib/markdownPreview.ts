import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js/lib/common';
import DOMPurify from 'dompurify';

const markedInstance = new Marked(
  markedHighlight({
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return hljs.highlight(code, { language: lang }).value;
        } catch {
          // fallback below
        }
      }
      try {
        return hljs.highlightAuto(code).value;
      } catch {
        return code;
      }
    },
  }),
  {
    gfm: true,
    breaks: false,
  }
);

markedInstance.use({
  renderer: {
    image({ href, title, text }) {
      const resolvedHref = resolveLocalAssetHref(href);
      const titleAttr = title ? ` title="${escapeHtmlAttr(title)}"` : '';
      const altAttr = escapeHtmlAttr(text || '');
      return `<figure class="folio-figure"><img src="${escapeHtmlAttr(resolvedHref)}" alt="${altAttr}"${titleAttr} loading="lazy" />${
        title ? `<figcaption>${escapeHtmlText(title)}</figcaption>` : ''
      }</figure>`;
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const safeHref = href || '#';
      const isExternal = /^https?:\/\//i.test(safeHref);
      const titleAttr = title ? ` title="${escapeHtmlAttr(title)}"` : '';
      const extra = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escapeHtmlAttr(safeHref)}"${titleAttr}${extra}>${inner}</a>`;
    },
  },
});

function resolveLocalAssetHref(href: string | null | undefined): string {
  if (!href) return '';
  const trimmed = href.trim();
  const match = trimmed.match(/^(?:\.\/)?assets\/(.+)$/);
  if (match?.[1]) {
    const filename = match[1].split('?')[0];
    return `/api/assets/${encodeURIComponent(decodeURIComponentSafe(filename))}`;
  }
  return trimmed;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderMarkdownToSafeHtml(markdown: string): string {
  const rawHtml = markedInstance.parse(markdown || '', { async: false }) as string;
  return DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ['target', 'rel', 'loading'],
    ADD_TAGS: ['figure', 'figcaption'],
  });
}

export interface LiveStats {
  words: number;
  characters: number;
  paragraphs: number;
  readingTimeMinutes: number;
}

export function computeLiveStats(markdown: string): LiveStats {
  const trimmed = markdown.trim();
  if (!trimmed) {
    return { words: 0, characters: 0, paragraphs: 0, readingTimeMinutes: 0 };
  }

  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[*_~]+/g, '')
    .trim();

  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const characters = markdown.length;
  const paragraphs = trimmed
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean).length;
  const readingTimeMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 230));

  return { words, characters, paragraphs, readingTimeMinutes };
}

export function slugifyClient(input: string): string {
  const cleaned = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return cleaned || 'untitled';
}

export function formatEditorialDate(isoDate: string): string {
  if (!isoDate) return '';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}
