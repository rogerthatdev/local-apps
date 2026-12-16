import { useMemo, useState } from 'react';
import {
  Copy,
  FilePlus2,
  FolderOpen,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PostStatus, PostSummary } from '../../shared/types';
import { formatEditorialDate } from '../lib/markdownPreview';

interface SidebarProps {
  posts: PostSummary[];
  activeFilename: string | null;
  contentDir: string;
  onSelectPost: (filename: string) => void;
  onCreatePost: () => void;
  onDuplicatePost: (filename: string) => void;
  onDeletePost: (filename: string) => void;
  onOpenFolderSwitcher: () => void;
}

type StatusFilter = 'all' | PostStatus;

function shortenPath(fullPath: string): string {
  const macHomeMatch = fullPath.match(/^\/Users\/[^/]+(.*)$/);
  if (macHomeMatch) {
    return `~${macHomeMatch[1] || ''}`;
  }
  return fullPath;
}

export function Sidebar({
  posts,
  activeFilename,
  contentDir,
  onSelectPost,
  onCreatePost,
  onDuplicatePost,
  onDeletePost,
  onOpenFolderSwitcher,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map = { all: posts.length, draft: 0, ready: 0, published: 0 };
    for (const p of posts) {
      map[p.frontmatter.status] += 1;
    }
    return map;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter !== 'all' && post.frontmatter.status !== statusFilter) {
        return false;
      }
      if (tagFilter && !post.frontmatter.tags.includes(tagFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        post.frontmatter.title.toLowerCase().includes(q) ||
        post.filename.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.frontmatter.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, query, statusFilter, tagFilter]);

  const allTags = useMemo(() => {
    const tagCounts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.frontmatter.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([t]) => t);
  }, [posts]);

  return (
    <aside className="folio-sidebar" aria-label="Posts">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">Folio</span>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--accent"
          onClick={onCreatePost}
          title="New Post (⌥⌘N)"
        >
          <FilePlus2 size={16} />
          <span>New</span>
        </button>
      </div>

      <div className="sidebar-search-wrap">
        <Search size={14} className="sidebar-search-icon" />
        <input
          type="text"
          className="sidebar-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter posts or tags…"
          aria-label="Filter posts"
        />
        {query && (
          <button
            type="button"
            className="sidebar-search-clear"
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="sidebar-filters" role="tablist" aria-label="Filter by status">
        {(['all', 'draft', 'ready', 'published'] as StatusFilter[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={statusFilter === key}
            className={`filter-pill ${statusFilter === key ? 'is-active' : ''}`}
            onClick={() => setStatusFilter(key)}
          >
            <span>{key === 'all' ? 'All' : key[0].toUpperCase() + key.slice(1)}</span>
            <span className="filter-count">{counts[key]}</span>
          </button>
        ))}
      </div>

      {allTags.length > 0 && (
        <div className="sidebar-tags">
          {allTags.map((tag) => {
            const active = tagFilter === tag;
            return (
              <button
                key={tag}
                type="button"
                className={`sidebar-tag-chip ${active ? 'is-active' : ''}`}
                onClick={() => setTagFilter(active ? null : tag)}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}

      <div className="sidebar-list">
        {filteredPosts.length === 0 ? (
          <div className="sidebar-empty">
            <p>{posts.length === 0 ? 'No posts in this folder yet.' : 'No matching posts.'}</p>
            {posts.length === 0 ? (
              <button type="button" className="btn-subtle" onClick={onCreatePost}>
                Create your first post
              </button>
            ) : (
              <button
                type="button"
                className="btn-subtle"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                  setTagFilter(null);
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isActive = post.filename === activeFilename;
            const isConfirming = confirmDelete === post.filename;

            return (
              <div
                key={post.filename}
                className={`post-card ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  if (!isConfirming) onSelectPost(post.filename);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPost(post.filename);
                  }
                }}
              >
                <div className="post-card-top">
                  <span
                    className={`status-dot status-dot--${post.frontmatter.status}`}
                    title={`Status: ${post.frontmatter.status}`}
                  />
                  <span className="post-card-title">
                    {post.frontmatter.title || post.filename}
                  </span>
                </div>

                <div className="post-card-meta">
                  <span>{formatEditorialDate(post.frontmatter.date)}</span>
                  <span className="meta-sep">·</span>
                  <span>{post.wordCount.toLocaleString()} words</span>
                </div>

                {post.excerpt && <p className="post-card-excerpt">{post.excerpt}</p>}

                {isConfirming ? (
                  <div
                    className="post-card-confirm"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span>Delete file?</span>
                    <button
                      type="button"
                      className="confirm-danger"
                      onClick={() => {
                        setConfirmDelete(null);
                        onDeletePost(post.filename);
                      }}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      className="confirm-cancel"
                      onClick={() => setConfirmDelete(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div
                    className="post-card-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="card-action-btn"
                      onClick={() => onDuplicatePost(post.filename)}
                      title="Duplicate post"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className="card-action-btn card-action-btn--danger"
                      onClick={() => setConfirmDelete(post.filename)}
                      title="Delete post from disk"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          className="folder-trigger"
          onClick={onOpenFolderSwitcher}
          title={`Local content folder: ${contentDir}`}
        >
          <FolderOpen size={14} className="folder-trigger-icon" />
          <span className="folder-trigger-path">{shortenPath(contentDir)}</span>
        </button>
      </div>
    </aside>
  );
}
