import { useEffect, useState } from 'react';
import {
  ArrowUp,
  Check,
  FileText,
  Folder,
  FolderPlus,
  Home,
  X,
} from 'lucide-react';
import type { BrowseResult, WorkspaceConfig } from '../../shared/types';
import { browseDirectory, createDirectory } from '../lib/api';

interface FolderSwitcherModalProps {
  config: WorkspaceConfig;
  onSelectFolder: (folderPath: string, createIfMissing?: boolean) => Promise<void>;
  onClose: () => void;
}

export function FolderSwitcherModal({
  config,
  onSelectFolder,
  onClose,
}: FolderSwitcherModalProps) {
  const [pathInput, setPathInput] = useState(config.contentDir);
  const [browse, setBrowse] = useState<BrowseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadDir = async (dirPath?: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await browseDirectory(dirPath);
      setBrowse(result);
      setPathInput(result.currentPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read folder');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDir(config.contentDir);
  }, [config.contentDir]);

  const handleUsePath = async (targetPath: string, createIfMissing = false) => {
    setSubmitting(true);
    setError(null);
    try {
      await onSelectFolder(targetPath, createIfMissing);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch folder');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubfolder = async () => {
    if (!browse || !newFolderName.trim()) return;
    setError(null);
    try {
      const created = await createDirectory(browse.currentPath, newFolderName.trim());
      setNewFolderName('');
      setCreatingFolder(false);
      await loadDir(created.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create folder');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card--wide"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Choose Content Folder"
      >
        <div className="modal-header">
          <div>
            <h2>Local Content Folder</h2>
            <p className="modal-subtitle">
              Point Folio at any folder on your Mac — your drafts and <code>assets/</code> live right there.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form
          className="folder-path-form"
          onSubmit={(e) => {
            e.preventDefault();
            void handleUsePath(pathInput, true);
          }}
        >
          <input
            type="text"
            className="field-input field-input--mono"
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
            placeholder="~/blog/content/posts"
          />
          <button
            type="button"
            className="btn-subtle"
            onClick={() => void loadDir(pathInput)}
          >
            Browse
          </button>
          <button type="submit" className="btn-primary" disabled={submitting || !pathInput.trim()}>
            <Check size={14} />
            {submitting ? 'Switching…' : 'Use Folder'}
          </button>
        </form>

        {error && <p className="field-error">{error}</p>}

        {config.recentDirs.length > 1 && (
          <div className="recent-dirs">
            <span className="field-label">Recent Folders</span>
            <div className="recent-dir-chips">
              {config.recentDirs.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  className={`recent-dir-chip ${dir === config.contentDir ? 'is-current' : ''}`}
                  onClick={() => void handleUsePath(dir, false)}
                >
                  {dir.replace(/^\/Users\/[^/]+/, '~')}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="folder-browser">
          <div className="folder-browser-bar">
            <div className="folder-nav-btns">
              <button
                type="button"
                className="icon-btn"
                onClick={() => browse && void loadDir(browse.homePath)}
                title="Home folder"
              >
                <Home size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => browse?.parentPath && void loadDir(browse.parentPath)}
                disabled={!browse?.parentPath}
                title="Parent folder"
              >
                <ArrowUp size={14} />
              </button>
              <span className="folder-current-crumb">
                {browse?.currentPath || config.contentDir}
              </span>
            </div>
            <button
              type="button"
              className="btn-inline"
              onClick={() => setCreatingFolder((v) => !v)}
            >
              <FolderPlus size={13} /> New Folder
            </button>
          </div>

          {creatingFolder && (
            <div className="new-folder-bar">
              <input
                type="text"
                className="field-input"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateSubfolder();
                  }
                }}
                placeholder="Folder name (e.g. posts)"
                autoFocus
              />
              <button
                type="button"
                className="btn-primary"
                onClick={() => void handleCreateSubfolder()}
                disabled={!newFolderName.trim()}
              >
                Create
              </button>
            </div>
          )}

          <div className="folder-browser-list">
            {loading ? (
              <div className="folder-browser-empty">Loading…</div>
            ) : !browse || browse.directories.length === 0 ? (
              <div className="folder-browser-empty">No subfolders here.</div>
            ) : (
              browse.directories.map((dir) => (
                <button
                  key={dir.path}
                  type="button"
                  className="folder-row"
                  onClick={() => void loadDir(dir.path)}
                  onDoubleClick={() => void handleUsePath(dir.path, false)}
                >
                  <Folder size={15} className="folder-row-icon" />
                  <span className="folder-row-name">{dir.name}</span>
                  {dir.hasMarkdown && (
                    <span className="folder-md-badge" title="Contains Markdown files">
                      <FileText size={11} /> .md
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
