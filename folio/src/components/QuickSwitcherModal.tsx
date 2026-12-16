import { useEffect, useMemo, useState } from 'react';
import { FilePlus2, Search } from 'lucide-react';
import type { PostSummary } from '../../shared/types';
import { formatEditorialDate } from '../lib/markdownPreview';

interface QuickSwitcherModalProps {
  posts: PostSummary[];
  activeFilename: string | null;
  onSelectPost: (filename: string) => void;
  onCreatePostWithTitle: (title: string) => void;
  onClose: () => void;
}

export function QuickSwitcherModal({
  posts,
  activeFilename,
  onSelectPost,
  onCreatePostWithTitle,
  onClose,
}: QuickSwitcherModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.frontmatter.title.toLowerCase().includes(q) ||
        p.filename.toLowerCase().includes(q) ||
        p.frontmatter.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [posts, query]);

  const showCreateOption = query.trim().length > 0;
  const totalItems = matches.length + (showCreateOption ? 1 : 0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const executeSelection = (idx: number) => {
    if (idx < matches.length) {
      onSelectPost(matches[idx].filename);
      onClose();
    } else if (showCreateOption) {
      onCreatePostWithTitle(query.trim());
      onClose();
    }
  };

  return (
    <div className="modal-backdrop modal-backdrop--top" onClick={onClose}>
      <div
        className="quick-switcher-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Quick Switcher"
      >
        <div className="quick-switcher-input-wrap">
          <Search size={16} className="qs-icon" />
          <input
            type="text"
            className="quick-switcher-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => (totalItems > 0 ? (i + 1) % totalItems : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => (totalItems > 0 ? (i - 1 + totalItems) % totalItems : 0));
              } else if (e.key === 'Enter' && totalItems > 0) {
                e.preventDefault();
                executeSelection(selectedIndex);
              }
            }}
            placeholder="Jump to a post or type a title to create…"
            autoFocus
          />
          <kbd className="qs-esc">Esc</kbd>
        </div>

        <div className="quick-switcher-list">
          {matches.map((post, idx) => (
            <button
              key={post.filename}
              type="button"
              className={`qs-item ${idx === selectedIndex ? 'is-selected' : ''} ${
                post.filename === activeFilename ? 'is-current' : ''
              }`}
              onMouseEnter={() => setSelectedIndex(idx)}
              onClick={() => executeSelection(idx)}
            >
              <div className="qs-item-main">
                <span className={`status-dot status-dot--${post.frontmatter.status}`} />
                <span className="qs-item-title">{post.frontmatter.title}</span>
                <span className="qs-item-file">{post.filename}</span>
              </div>
              <span className="qs-item-date">{formatEditorialDate(post.frontmatter.date)}</span>
            </button>
          ))}

          {showCreateOption && (
            <button
              type="button"
              className={`qs-item qs-item--create ${
                selectedIndex === matches.length ? 'is-selected' : ''
              }`}
              onMouseEnter={() => setSelectedIndex(matches.length)}
              onClick={() => executeSelection(matches.length)}
            >
              <div className="qs-item-main">
                <FilePlus2 size={14} />
                <span>Create new post “{query.trim()}”</span>
              </div>
              <span className="qs-item-date">Enter</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
