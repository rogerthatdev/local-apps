import { useMemo } from 'react';
import type { PostFrontmatter } from '../../shared/types';
import {
  computeLiveStats,
  formatEditorialDate,
  renderMarkdownToSafeHtml,
} from '../lib/markdownPreview';

interface MarkdownPreviewProps {
  frontmatter: PostFrontmatter;
  content: string;
  compactHeader?: boolean;
}

export function MarkdownPreview({
  frontmatter,
  content,
  compactHeader = false,
}: MarkdownPreviewProps) {
  const html = useMemo(() => renderMarkdownToSafeHtml(content), [content]);
  const stats = useMemo(() => computeLiveStats(content), [content]);

  return (
    <article className={`folio-preview ${compactHeader ? 'folio-preview--compact' : ''}`}>
      <header className="folio-preview-header">
        <div className="folio-preview-meta">
          <span className={`status-pill status-pill--${frontmatter.status}`}>
            <span className="status-dot" />
            {frontmatter.status}
          </span>
          {frontmatter.date && (
            <>
              <span className="meta-sep">·</span>
              <time dateTime={frontmatter.date}>{formatEditorialDate(frontmatter.date)}</time>
            </>
          )}
          {stats.words > 0 && (
            <>
              <span className="meta-sep">·</span>
              <span>{stats.readingTimeMinutes} min read</span>
            </>
          )}
        </div>

        <h1 className="folio-preview-title">
          {frontmatter.title.trim() || 'Untitled Draft'}
        </h1>

        {frontmatter.description.trim() && (
          <p className="folio-preview-lead">{frontmatter.description}</p>
        )}

        {frontmatter.tags.length > 0 && (
          <div className="folio-preview-tags">
            {frontmatter.tags.map((tag) => (
              <span key={tag} className="preview-tag">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </header>

      {content.trim() ? (
        <div
          className="folio-prose"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <p className="folio-preview-empty">
          Start writing on the canvas to preview how your article will read when published.
        </p>
      )}
    </article>
  );
}
