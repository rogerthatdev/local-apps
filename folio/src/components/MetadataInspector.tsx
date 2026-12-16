import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clipboard,
  Download,
  ImagePlus,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { AssetInfo, PostDocument, PostFrontmatter, PostStatus } from '../../shared/types';
import { slugifyClient } from '../lib/markdownPreview';

interface MetadataInspectorProps {
  post: PostDocument;
  frontmatter: PostFrontmatter;
  allTags: string[];
  assets: AssetInfo[];
  onChangeFrontmatter: (next: PostFrontmatter) => void;
  onRenameFile: (nextSlug: string) => Promise<void>;
  onUploadImage: (file: File) => Promise<{ alt: string; relativePath: string } | null>;
  onInsertAsset: (asset: AssetInfo) => void;
  onDeleteAsset: (filename: string) => Promise<void>;
  onClose: () => void;
}

export function MetadataInspector({
  post,
  frontmatter,
  allTags,
  assets,
  onChangeFrontmatter,
  onRenameFile,
  onUploadImage,
  onInsertAsset,
  onDeleteAsset,
  onClose,
}: MetadataInspectorProps) {
  const [tagInput, setTagInput] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [copiedPath, setCopiedPath] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const expectedFilename = `${slugifyClient(frontmatter.slug || frontmatter.title)}.md`;
  const filenameMatchesSlug = post.filename === expectedFilename;

  const tagSuggestions = useMemo(() => {
    const q = tagInput.trim().toLowerCase();
    return allTags
      .filter((t) => !frontmatter.tags.includes(t))
      .filter((t) => (!q ? true : t.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [allTags, frontmatter.tags, tagInput]);

  const checklist = useMemo(() => {
    return [
      {
        label: 'Title set',
        ok: frontmatter.title.trim().length > 0 && frontmatter.title.trim() !== 'Untitled Draft',
      },
      {
        label: 'Filename matches slug',
        ok: filenameMatchesSlug,
      },
      {
        label: 'Excerpt / meta description',
        ok: frontmatter.description.trim().length >= 20,
      },
      {
        label: 'At least one tag',
        ok: frontmatter.tags.length > 0,
      },
      {
        label: 'Local images verified',
        ok: post.missingAssets.length === 0,
      },
      {
        label: 'Status marked Ready or Published',
        ok: frontmatter.status === 'ready' || frontmatter.status === 'published',
      },
    ];
  }, [frontmatter, filenameMatchesSlug, post.missingAssets.length]);

  const readyCount = checklist.filter((c) => c.ok).length;

  const updateField = <K extends keyof PostFrontmatter>(key: K, value: PostFrontmatter[K]) => {
    onChangeFrontmatter({
      ...frontmatter,
      [key]: value,
    });
  };

  const addTag = (raw: string) => {
    const cleaned = raw
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean);
    if (cleaned.length === 0) return;
    const nextTags = Array.from(new Set([...frontmatter.tags, ...cleaned]));
    updateField('tags', nextTags);
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    updateField(
      'tags',
      frontmatter.tags.filter((t) => t !== tag)
    );
  };

  const handleAddCustomField = () => {
    const key = customKey.trim();
    if (!key) return;
    let parsedValue: unknown = customValue.trim();
    if (parsedValue === 'true') parsedValue = true;
    else if (parsedValue === 'false') parsedValue = false;
    else if (/^-?\d+(\.\d+)?$/.test(String(parsedValue))) parsedValue = Number(parsedValue);

    updateField('extra', {
      ...frontmatter.extra,
      [key]: parsedValue,
    });
    setCustomKey('');
    setCustomValue('');
  };

  const handleRemoveCustomField = (key: string) => {
    const nextExtra = { ...frontmatter.extra };
    delete nextExtra[key];
    updateField('extra', nextExtra);
  };

  const handleSyncFilename = async () => {
    setRenameError(null);
    setRenaming(true);
    try {
      await onRenameFile(frontmatter.slug || frontmatter.title);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : 'Rename failed');
    } finally {
      setRenaming(false);
    }
  };

  const handleCopyPath = async () => {
    await navigator.clipboard.writeText(post.path);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 1600);
  };

  const handleCopyRawMarkdown = async () => {
    await navigator.clipboard.writeText(post.raw);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1600);
  };

  const handleDownloadMd = () => {
    const blob = new Blob([post.raw], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = post.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <aside className="folio-inspector" aria-label="Post Metadata">
      <div className="inspector-header">
        <span className="inspector-title">Post Metadata</span>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          title="Close inspector (⌘;)"
          aria-label="Close inspector"
        >
          <X size={15} />
        </button>
      </div>

      <div className="inspector-body">
        {/* Status */}
        <section className="inspector-section">
          <label className="field-label">Pipeline Status</label>
          <div className="status-segment">
            {(['draft', 'ready', 'published'] as PostStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                className={`status-seg-btn ${frontmatter.status === status ? 'is-active' : ''}`}
                onClick={() => updateField('status', status)}
              >
                <span className={`status-dot status-dot--${status}`} />
                {status[0].toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>
        </section>

        {/* Slug & Filename */}
        <section className="inspector-section">
          <div className="field-label-row">
            <label className="field-label" htmlFor="fm-slug">
              Slug
            </label>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => updateField('slug', slugifyClient(frontmatter.title))}
            >
              From title
            </button>
          </div>
          <input
            id="fm-slug"
            type="text"
            className="field-input field-input--mono"
            value={frontmatter.slug}
            onChange={(e) => updateField('slug', e.target.value)}
            onBlur={() => updateField('slug', slugifyClient(frontmatter.slug || frontmatter.title))}
            placeholder="my-post-slug"
          />
          <div className="filename-row">
            <span className="filename-chip" title={post.path}>
              {post.filename}
            </span>
            {!filenameMatchesSlug && (
              <button
                type="button"
                className="btn-inline"
                onClick={handleSyncFilename}
                disabled={renaming}
                title={`Rename disk file to ${expectedFilename}`}
              >
                <RefreshCw size={12} />
                {renaming ? 'Renaming…' : `Rename to ${expectedFilename}`}
              </button>
            )}
          </div>
          {renameError && <p className="field-error">{renameError}</p>}
        </section>

        {/* Dates */}
        <section className="inspector-section inspector-grid-2">
          <div>
            <label className="field-label" htmlFor="fm-date">
              Publish Date
            </label>
            <input
              id="fm-date"
              type="date"
              className="field-input field-input--mono"
              value={frontmatter.date}
              onChange={(e) => updateField('date', e.target.value)}
            />
          </div>
          <div>
            <div className="field-label-row">
              <label className="field-label" htmlFor="fm-updated">
                Updated
              </label>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => updateField('updated', frontmatter.updated ? undefined : today)}
              >
                {frontmatter.updated ? 'Clear' : 'Today'}
              </button>
            </div>
            <input
              id="fm-updated"
              type="date"
              className="field-input field-input--mono"
              value={frontmatter.updated ?? ''}
              onChange={(e) => updateField('updated', e.target.value || undefined)}
            />
          </div>
        </section>

        {/* Description / Excerpt */}
        <section className="inspector-section">
          <div className="field-label-row">
            <label className="field-label" htmlFor="fm-desc">
              Description / Excerpt
            </label>
            <span className="char-counter">{frontmatter.description.length} chars</span>
          </div>
          <textarea
            id="fm-desc"
            className="field-textarea"
            rows={3}
            value={frontmatter.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="A concise 1–2 sentence summary for your blog feed and RSS…"
          />
        </section>

        {/* Tags */}
        <section className="inspector-section">
          <label className="field-label" htmlFor="fm-tags">
            Tags
          </label>
          <div className="tag-editor">
            {frontmatter.tags.map((tag) => (
              <span key={tag} className="tag-pill">
                #{tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
            <input
              id="fm-tags"
              type="text"
              className="tag-input"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addTag(tagInput);
                } else if (e.key === 'Backspace' && !tagInput && frontmatter.tags.length > 0) {
                  removeTag(frontmatter.tags[frontmatter.tags.length - 1]);
                }
              }}
              onBlur={() => {
                if (tagInput.trim()) addTag(tagInput);
              }}
              placeholder="Add tag…"
            />
          </div>
          {tagSuggestions.length > 0 && (
            <div className="tag-suggestions">
              {tagSuggestions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="tag-suggest-btn"
                  onClick={() => addTag(tag)}
                >
                  + {tag}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Custom YAML Frontmatter Fields */}
        <section className="inspector-section">
          <label className="field-label">Custom YAML Fields</label>
          {Object.keys(frontmatter.extra).length > 0 && (
            <div className="custom-fields-list">
              {Object.entries(frontmatter.extra).map(([key, value]) => (
                <div key={key} className="custom-field-row">
                  <span className="custom-field-key">{key}</span>
                  <span className="custom-field-val">
                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                  </span>
                  <button
                    type="button"
                    className="custom-field-del"
                    onClick={() => handleRemoveCustomField(key)}
                    aria-label={`Remove field ${key}`}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="custom-field-add">
            <input
              type="text"
              className="field-input field-input--mono"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              placeholder="key (e.g. series)"
            />
            <input
              type="text"
              className="field-input"
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomField();
                }
              }}
              placeholder="value"
            />
            <button
              type="button"
              className="icon-btn"
              onClick={handleAddCustomField}
              disabled={!customKey.trim()}
              title="Add custom YAML field"
            >
              <Plus size={14} />
            </button>
          </div>
        </section>

        {/* Publishing Pipeline Readiness */}
        <section className="inspector-section">
          <div className="field-label-row">
            <span className="field-label">Pipeline Readiness</span>
            <span className="readiness-score">
              {readyCount}/{checklist.length}
            </span>
          </div>
          <ul className="readiness-list">
            {checklist.map((item) => (
              <li key={item.label} className={item.ok ? 'is-ok' : 'is-pending'}>
                {item.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
          {post.missingAssets.length > 0 && (
            <div className="missing-assets-box">
              <strong>Missing local images:</strong>
              {post.missingAssets.map((a) => (
                <code key={a}>{a}</code>
              ))}
            </div>
          )}
        </section>

        {/* Local Assets */}
        <section className="inspector-section">
          <div className="field-label-row">
            <span className="field-label">Local Images (assets/)</span>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={12} /> Upload
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const uploaded = await onUploadImage(file);
                if (uploaded) {
                  onInsertAsset({
                    filename: uploaded.relativePath.replace(/^assets\//, ''),
                    relativePath: uploaded.relativePath,
                    url: `/api/assets/${encodeURIComponent(
                      uploaded.relativePath.replace(/^assets\//, '')
                    )}`,
                    sizeBytes: file.size,
                    mtimeMs: Date.now(),
                  });
                }
                e.target.value = '';
              }}
            />
          </div>
          {assets.length === 0 ? (
            <p className="inspector-hint">
              Paste or drag any image onto the editor to save it to <code>assets/</code>.
            </p>
          ) : (
            <div className="asset-grid">
              {assets.slice(0, 12).map((asset) => (
                <div key={asset.filename} className="asset-tile">
                  <button
                    type="button"
                    className="asset-thumb-btn"
                    onClick={() => onInsertAsset(asset)}
                    title={`Insert ${asset.relativePath}`}
                  >
                    <img src={asset.url} alt={asset.filename} loading="lazy" />
                    <span className="asset-name">{asset.filename}</span>
                  </button>
                  <button
                    type="button"
                    className="asset-del-btn"
                    onClick={() => void onDeleteAsset(asset.filename)}
                    title="Delete image from assets/"
                    aria-label={`Delete ${asset.filename}`}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Disk file export / actions */}
        <section className="inspector-section inspector-actions">
          <div className="disk-path-box" title={post.path}>
            <code>{post.path}</code>
          </div>
          <div className="inspector-btn-row">
            <button type="button" className="btn-subtle" onClick={handleCopyPath}>
              {copiedPath ? <Check size={13} /> : <Clipboard size={13} />}
              {copiedPath ? 'Path Copied' : 'Copy Path'}
            </button>
            <button type="button" className="btn-subtle" onClick={handleCopyRawMarkdown}>
              {copiedMd ? <Check size={13} /> : <Clipboard size={13} />}
              {copiedMd ? 'Copied .md' : 'Copy Raw'}
            </button>
            <button type="button" className="btn-subtle" onClick={handleDownloadMd}>
              <Download size={13} />
              Export
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}
