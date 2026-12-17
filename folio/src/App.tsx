import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlignCenter,
  AlertTriangle,
  Columns2,
  Eye,
  Focus,
  Keyboard,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  PenLine,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import type {
  AssetInfo,
  EditorPreferences,
  PostDocument,
  PostFrontmatter,
  PostSummary,
  ViewMode,
  WorkspaceConfig,
} from '../shared/types';
import {
  ConflictError,
  createNewPost,
  deleteAssetOnDisk,
  deletePostOnDisk,
  duplicatePostOnDisk,
  fetchAssets,
  fetchConfig,
  fetchPost,
  fetchPosts,
  renamePostOnDisk,
  savePostToDisk,
  updateContentDir,
  uploadImageAsset,
} from './lib/api';
import { computeLiveStats, formatEditorialDate } from './lib/markdownPreview';
import { FocusEditor, type FocusEditorHandle } from './components/FocusEditor';
import { MarkdownPreview } from './components/MarkdownPreview';
import { Sidebar } from './components/Sidebar';
import { MetadataInspector } from './components/MetadataInspector';
import { TypographyPopover } from './components/TypographyPopover';
import { FolderSwitcherModal } from './components/FolderSwitcherModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { QuickSwitcherModal } from './components/QuickSwitcherModal';

const PREFS_STORAGE_KEY = 'folio:preferences:v1';
const LAST_POST_STORAGE_KEY = 'folio:lastPost:v1';

const DEFAULT_PREFS: EditorPreferences = {
  theme: 'light',
  fontFamily: 'serif',
  fontSize: 'md',
  measure: 'medium',
  viewMode: 'write',
  focusMode: false,
  focusDimming: false,
  focusGranularity: 'paragraph',
  typewriterMode: false,
  wordGoal: 0,
};

function loadPreferences(): EditorPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<EditorPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

export function App() {
  const [config, setConfig] = useState<WorkspaceConfig | null>(null);
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [assets, setAssets] = useState<AssetInfo[]>([]);
  const [activePost, setActivePost] = useState<PostDocument | null>(null);
  const [frontmatter, setFrontmatter] = useState<PostFrontmatter | null>(null);
  const [content, setContent] = useState('');
  const [docEpoch, setDocEpoch] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [toast, setToast] = useState<string | null>(null);
  const [conflictPost, setConflictPost] = useState<PostDocument | null>(null);

  const [prefs, setPrefs] = useState<EditorPreferences>(loadPreferences);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [showTypography, setShowTypography] = useState(false);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showQuickSwitcher, setShowQuickSwitcher] = useState(false);
  const [chromeFaded, setChromeFaded] = useState(false);

  const editorRef = useRef<FocusEditorHandle | null>(null);
  const editorScrollRef = useRef<HTMLDivElement | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const editVersionRef = useRef(0);
  const isDirtyRef = useRef(false);
  const prevSidebarBeforeFocusRef = useRef(true);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);

  const draftRef = useRef<{
    filename: string | null;
    frontmatter: PostFrontmatter | null;
    content: string;
    mtimeMs: number;
  }>({
    filename: null,
    frontmatter: null,
    content: '',
    mtimeMs: 0,
  });

  draftRef.current = {
    filename: activePost?.filename ?? null,
    frontmatter,
    content,
    mtimeMs: activePost?.mtimeMs ?? 0,
  };

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updatePrefs = useCallback((patch: Partial<EditorPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  // Resolve system/light/dark theme attribute on document root
  useEffect(() => {
    const applyTheme = () => {
      const resolved =
        prefs.theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : prefs.theme;
      document.documentElement.dataset.theme = resolved;
    };
    applyTheme();
    if (prefs.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [prefs.theme]);

  // Auto-resize title textarea whenever title or font changes
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [frontmatter?.title, prefs.fontFamily, prefs.fontSize, prefs.measure, prefs.viewMode, sidebarOpen, inspectorOpen]);

  const flushSave = useCallback(
    async (options?: { force?: boolean; silent?: boolean }): Promise<PostDocument | null> => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      const { filename, frontmatter: fm, content: body, mtimeMs } = draftRef.current;
      if (!filename || !fm) return null;
      if (!isDirtyRef.current && !options?.force) return null;

      const capturedVersion = editVersionRef.current;
      setSaveStatus('saving');

      try {
        const saved = await savePostToDisk(filename, {
          frontmatter: fm,
          content: body,
          expectedMtimeMs: mtimeMs,
          force: options?.force,
        });

        setConflictPost(null);
        setActivePost((prev) =>
          prev && prev.filename === saved.filename ? saved : prev
        );
        setPosts((prev) =>
          prev.map((item) =>
            item.filename === saved.filename
              ? {
                  filename: saved.filename,
                  path: saved.path,
                  frontmatter: saved.frontmatter,
                  excerpt: saved.excerpt,
                  wordCount: saved.wordCount,
                  readingTimeMinutes: saved.readingTimeMinutes,
                  mtimeMs: saved.mtimeMs,
                  createdAtMs: saved.createdAtMs,
                }
              : item
          )
        );

        if (editVersionRef.current === capturedVersion) {
          isDirtyRef.current = false;
          setSaveStatus('saved');
        }
        if (!options?.silent) {
          showToast('Saved to disk');
        }
        return saved;
      } catch (err) {
        if (err instanceof ConflictError) {
          setConflictPost(err.diskPost);
          setSaveStatus('error');
          return null;
        }
        setSaveStatus('error');
        showToast(err instanceof Error ? err.message : 'Save failed');
        return null;
      }
    },
    [showToast]
  );

  const scheduleAutoSave = useCallback(() => {
    isDirtyRef.current = true;
    editVersionRef.current += 1;
    setSaveStatus('dirty');

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushSave({ silent: true });
    }, 550);
  }, [flushSave]);

  const openPost = useCallback(
    async (filename: string, skipFlush = false) => {
      if (!skipFlush && isDirtyRef.current) {
        await flushSave({ silent: true });
      }
      try {
        const doc = await fetchPost(filename);
        setActivePost(doc);
        setFrontmatter(doc.frontmatter);
        setContent(doc.content);
        setDocEpoch((n) => n + 1);
        setConflictPost(null);
        isDirtyRef.current = false;
        setSaveStatus('saved');
        try {
          localStorage.setItem(LAST_POST_STORAGE_KEY, doc.filename);
        } catch {
          // ignore
        }
        if (editorScrollRef.current) {
          editorScrollRef.current.scrollTop = 0;
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to open post');
      }
    },
    [flushSave, showToast]
  );

  const refreshWorkspace = useCallback(
    async (preferredFilename?: string | null) => {
      setLoading(true);
      try {
        const [cfg, postRes, assetList] = await Promise.all([
          fetchConfig(),
          fetchPosts(),
          fetchAssets(),
        ]);
        setConfig(cfg);
        setPosts(postRes.posts);
        setAssets(assetList);

        const targetName =
          preferredFilename && postRes.posts.some((p) => p.filename === preferredFilename)
            ? preferredFilename
            : postRes.posts[0]?.filename ?? null;

        if (targetName) {
          await openPost(targetName, true);
        } else {
          setActivePost(null);
          setFrontmatter(null);
          setContent('');
          isDirtyRef.current = false;
          setSaveStatus('saved');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load workspace');
      } finally {
        setLoading(false);
      }
    },
    [openPost, showToast]
  );

  // Initial load
  useEffect(() => {
    const remembered = (() => {
      try {
        return localStorage.getItem(LAST_POST_STORAGE_KEY);
      } catch {
        return null;
      }
    })();
    void refreshWorkspace(remembered);
  }, [refreshWorkspace]);

  // Refresh silently on window focus to detect external git / CLI edits
  useEffect(() => {
    const onWindowFocus = async () => {
      try {
        const postRes = await fetchPosts();
        setPosts(postRes.posts);

        const current = draftRef.current;
        if (!current.filename) return;
        const fresh = await fetchPost(current.filename).catch(() => null);
        if (!fresh) return;

        if (Math.abs(fresh.mtimeMs - current.mtimeMs) > 5) {
          if (!isDirtyRef.current) {
            setActivePost(fresh);
            setFrontmatter(fresh.frontmatter);
            setContent(fresh.content);
            showToast('Reloaded external disk update');
          } else {
            setConflictPost(fresh);
          }
        }
      } catch {
        // ignore transient errors on focus
      }
    };
    window.addEventListener('focus', onWindowFocus);
    return () => window.removeEventListener('focus', onWindowFocus);
  }, [showToast]);

  // Warn before closing tab if unsaved changes are pending
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const handleCreatePost = useCallback(
    async (initialTitle?: string) => {
      if (isDirtyRef.current) {
        await flushSave({ silent: true });
      }
      try {
        const created = await createNewPost(
          initialTitle ? { title: initialTitle } : {}
        );
        const postRes = await fetchPosts();
        setPosts(postRes.posts);
        setActivePost(created);
        setFrontmatter(created.frontmatter);
        setContent(created.content);
        setDocEpoch((n) => n + 1);
        isDirtyRef.current = false;
        setSaveStatus('saved');
        setConflictPost(null);
        try {
          localStorage.setItem(LAST_POST_STORAGE_KEY, created.filename);
        } catch {
          // ignore
        }
        requestAnimationFrame(() => {
          titleRef.current?.focus();
          titleRef.current?.select();
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to create post');
      }
    },
    [flushSave, showToast]
  );

  const handleDuplicatePost = useCallback(
    async (filename: string) => {
      if (isDirtyRef.current) {
        await flushSave({ silent: true });
      }
      try {
        const copy = await duplicatePostOnDisk(filename);
        const postRes = await fetchPosts();
        setPosts(postRes.posts);
        await openPost(copy.filename, true);
        showToast(`Duplicated as ${copy.filename}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to duplicate post');
      }
    },
    [flushSave, openPost, showToast]
  );

  const handleDeletePost = useCallback(
    async (filename: string) => {
      try {
        await deletePostOnDisk(filename);
        const postRes = await fetchPosts();
        setPosts(postRes.posts);
        if (draftRef.current.filename === filename) {
          isDirtyRef.current = false;
          if (postRes.posts.length > 0) {
            await openPost(postRes.posts[0].filename, true);
          } else {
            setActivePost(null);
            setFrontmatter(null);
            setContent('');
          }
        }
        showToast(`Deleted ${filename}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to delete post');
      }
    },
    [openPost, showToast]
  );

  const handleRenameFile = useCallback(
    async (nextSlug: string) => {
      if (!activePost) return;
      if (isDirtyRef.current) {
        await flushSave({ silent: true });
      }
      const renamed = await renamePostOnDisk(activePost.filename, nextSlug, true);
      const postRes = await fetchPosts();
      setPosts(postRes.posts);
      setActivePost(renamed);
      setFrontmatter(renamed.frontmatter);
      setContent(renamed.content);
      setDocEpoch((n) => n + 1);
      isDirtyRef.current = false;
      setSaveStatus('saved');
      try {
        localStorage.setItem(LAST_POST_STORAGE_KEY, renamed.filename);
      } catch {
        // ignore
      }
      showToast(`Renamed to ${renamed.filename}`);
    },
    [activePost, flushSave, showToast]
  );

  const handleSwitchFolder = useCallback(
    async (folderPath: string, createIfMissing = false) => {
      if (isDirtyRef.current) {
        await flushSave({ silent: true });
      }
      await updateContentDir(folderPath, createIfMissing);
      await refreshWorkspace(null);
      showToast('Switched content folder');
    },
    [flushSave, refreshWorkspace, showToast]
  );

  const handleContentChange = useCallback(
    (nextContent: string) => {
      setContent(nextContent);
      scheduleAutoSave();

      // Update sidebar word count optimistically
      const filename = draftRef.current.filename;
      const fm = draftRef.current.frontmatter;
      if (filename && fm) {
        const stats = computeLiveStats(nextContent);
        setPosts((prev) =>
          prev.map((item) =>
            item.filename === filename
              ? { ...item, wordCount: stats.words, readingTimeMinutes: stats.readingTimeMinutes }
              : item
          )
        );
      }
    },
    [scheduleAutoSave]
  );

  const handleFrontmatterChange = useCallback(
    (nextFm: PostFrontmatter) => {
      setFrontmatter(nextFm);
      scheduleAutoSave();

      const filename = draftRef.current.filename;
      if (filename) {
        setPosts((prev) =>
          prev.map((item) =>
            item.filename === filename ? { ...item, frontmatter: nextFm } : item
          )
        );
      }
    },
    [scheduleAutoSave]
  );

  const handleUploadImage = useCallback(
    async (file: File): Promise<{ alt: string; relativePath: string } | null> => {
      try {
        const uploaded = await uploadImageAsset(file, frontmatter?.slug || 'image');
        const nextAssets = await fetchAssets();
        setAssets(nextAssets);
        showToast(`Saved ${uploaded.relativePath}`);
        const cleanAlt = file.name
          ? file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
          : 'Image';
        return { alt: cleanAlt, relativePath: uploaded.relativePath };
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Image upload failed');
        return null;
      }
    },
    [frontmatter?.slug, showToast]
  );

  const handleDeleteAsset = useCallback(
    async (filename: string) => {
      try {
        await deleteAssetOnDisk(filename);
        setAssets(await fetchAssets());
        showToast(`Removed assets/${filename}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to delete image');
      }
    },
    [showToast]
  );

  const toggleFocusMode = useCallback(() => {
    setPrefs((prev) => {
      const entering = !prev.focusMode;
      if (entering) {
        prevSidebarBeforeFocusRef.current = sidebarOpen;
        setSidebarOpen(false);
        setInspectorOpen(false);
        setShowTypography(false);
      } else {
        setSidebarOpen(prevSidebarBeforeFocusRef.current);
        setChromeFaded(false);
      }
      const next = { ...prev, focusMode: entering };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [sidebarOpen]);

  const toggleFocusDimming = useCallback(() => {
    const next = !prefs.focusDimming;
    updatePrefs({ focusDimming: next });
    showToast(
      next
        ? `Focus dimming on (${prefs.focusGranularity === 'sentence' ? 'Sentence' : 'Paragraph'})`
        : 'Focus dimming off'
    );
  }, [prefs.focusDimming, prefs.focusGranularity, showToast, updatePrefs]);

  const cycleFocusGranularity = useCallback(() => {
    const next = prefs.focusGranularity === 'paragraph' ? 'sentence' : 'paragraph';
    updatePrefs({ focusGranularity: next, focusDimming: true });
    showToast(`Focus dimming: ${next === 'sentence' ? 'Sentence' : 'Paragraph'}`);
  }, [prefs.focusGranularity, showToast, updatePrefs]);

  const toggleTypewriterMode = useCallback(() => {
    const next = !prefs.typewriterMode;
    updatePrefs({ typewriterMode: next });
    showToast(next ? 'Typewriter scroll on' : 'Typewriter scroll off');
  }, [prefs.typewriterMode, showToast, updatePrefs]);

  const handleTypingActivity = useCallback(() => {
    if (prefs.focusMode) {
      setChromeFaded(true);
    }
  }, [prefs.focusMode]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!chromeFaded) return;
      const last = lastMousePosRef.current;
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      if (!last) return;
      const dist = Math.hypot(e.clientX - last.x, e.clientY - last.y);
      if (dist > 8) {
        setChromeFaded(false);
      }
    },
    [chromeFaded]
  );

  // Split-view proportional scroll sync
  const handleEditorScroll = useCallback(() => {
    if (prefs.viewMode !== 'split') return;
    const ed = editorScrollRef.current;
    const pv = previewScrollRef.current;
    if (!ed || !pv) return;
    const maxEd = ed.scrollHeight - ed.clientHeight;
    if (maxEd <= 0) return;
    const ratio = ed.scrollTop / maxEd;
    const maxPv = pv.scrollHeight - pv.clientHeight;
    if (maxPv > 0) {
      pv.scrollTop = ratio * maxPv;
    }
  }, [prefs.viewMode]);

  // Global macOS-friendly keyboard shortcuts (using e.code so Option+key works cleanly on macOS)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      if (e.key === 'Escape') {
        if (showQuickSwitcher) {
          setShowQuickSwitcher(false);
          return;
        }
        if (showShortcuts) {
          setShowShortcuts(false);
          return;
        }
        if (showFolderModal) {
          setShowFolderModal(false);
          return;
        }
        if (showTypography) {
          setShowTypography(false);
          return;
        }
        if (chromeFaded) {
          setChromeFaded(false);
          return;
        }
        if (prefs.focusMode) {
          toggleFocusMode();
          return;
        }
      }

      if (!mod) return;

      if (!e.altKey && !e.shiftKey && e.code === 'KeyS') {
        e.preventDefault();
        void flushSave({ force: false, silent: false });
        return;
      }

      if (!e.altKey && !e.shiftKey && e.code === 'Backslash') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
        return;
      }

      if (!e.altKey && !e.shiftKey && e.code === 'Semicolon') {
        e.preventDefault();
        setInspectorOpen((v) => !v);
        return;
      }

      if (!e.altKey && !e.shiftKey && e.code === 'KeyJ') {
        e.preventDefault();
        setShowQuickSwitcher((v) => !v);
        return;
      }

      if (!e.altKey && !e.shiftKey && e.code === 'Slash') {
        e.preventDefault();
        setShowShortcuts((v) => !v);
        return;
      }

      if (e.shiftKey && !e.altKey && e.code === 'KeyF') {
        e.preventDefault();
        toggleFocusMode();
        return;
      }

      if (e.shiftKey && !e.altKey && e.code === 'KeyE') {
        e.preventDefault();
        toggleFocusDimming();
        return;
      }

      if (e.altKey && !e.shiftKey) {
        if (e.code === 'KeyN') {
          e.preventDefault();
          void handleCreatePost();
          return;
        }
        if (e.code === 'KeyT') {
          e.preventDefault();
          toggleTypewriterMode();
          return;
        }
        if (e.code === 'Digit1') {
          e.preventDefault();
          updatePrefs({ viewMode: 'write' });
          return;
        }
        if (e.code === 'Digit2') {
          e.preventDefault();
          updatePrefs({ viewMode: 'split' });
          return;
        }
        if (e.code === 'Digit3') {
          e.preventDefault();
          updatePrefs({ viewMode: 'preview' });
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    chromeFaded,
    flushSave,
    handleCreatePost,
    prefs.focusMode,
    showFolderModal,
    showQuickSwitcher,
    showShortcuts,
    showTypography,
    toggleFocusDimming,
    toggleFocusMode,
    toggleTypewriterMode,
    updatePrefs,
  ]);

  const liveStats = useMemo(() => computeLiveStats(content), [content]);

  const allWorkspaceTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of posts) {
      for (const t of p.frontmatter.tags) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const goalProgress =
    prefs.wordGoal > 0 ? Math.min(100, Math.round((liveStats.words / prefs.wordGoal) * 100)) : 0;

  return (
    <div
      className={`folio-shell font-${prefs.fontFamily} size-${prefs.fontSize} measure-${prefs.measure} ${
        prefs.focusMode ? 'is-focus-mode' : ''
      } ${chromeFaded ? 'is-chrome-faded' : ''} ${
        prefs.focusDimming ? 'is-focus-dimming' : ''
      } ${prefs.typewriterMode ? 'is-typewriter' : ''}`}
      onMouseMove={handleMouseMove}
    >
      {/* Left Posts Sidebar */}
      <div className={`sidebar-slot ${sidebarOpen ? 'is-open' : 'is-closed'}`}>
        <Sidebar
          posts={posts}
          activeFilename={activePost?.filename ?? null}
          contentDir={config?.contentDir ?? './posts'}
          onSelectPost={(name) => void openPost(name)}
          onCreatePost={() => void handleCreatePost()}
          onDuplicatePost={(name) => void handleDuplicatePost(name)}
          onDeletePost={(name) => void handleDeletePost(name)}
          onOpenFolderSwitcher={() => setShowFolderModal(true)}
        />
      </div>

      {/* Main Writing Workspace */}
      <div className="folio-main">
        {/* Top Bar */}
        <header
          className="folio-topbar"
          onMouseEnter={() => setChromeFaded(false)}
        >
          <div className="topbar-left">
            <button
              type="button"
              className={`icon-btn ${sidebarOpen ? 'is-active' : ''}`}
              onClick={() => setSidebarOpen((v) => !v)}
              title="Toggle Sidebar (⌘\)"
              aria-label="Toggle Sidebar"
            >
              <PanelLeft size={16} />
            </button>

            {activePost && (
              <button
                type="button"
                className="topbar-file-pill"
                onClick={() => setShowQuickSwitcher(true)}
                title="Quick Switcher (⌘J)"
              >
                <span className={`status-dot status-dot--${frontmatter?.status ?? 'draft'}`} />
                <span className="topbar-filename">{activePost.filename}</span>
              </button>
            )}
          </div>

          <div className="topbar-center">
            <div className="view-switcher" role="tablist" aria-label="Editor View">
              {(
                [
                  { id: 'write', label: 'Write', Icon: PenLine, hint: '⌥⌘1' },
                  { id: 'split', label: 'Split', Icon: Columns2, hint: '⌥⌘2' },
                  { id: 'preview', label: 'Preview', Icon: Eye, hint: '⌥⌘3' },
                ] as { id: ViewMode; label: string; Icon: typeof PenLine; hint: string }[]
              ).map(({ id, label, Icon, hint }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={prefs.viewMode === id}
                  className={`view-tab ${prefs.viewMode === id ? 'is-active' : ''}`}
                  onClick={() => updatePrefs({ viewMode: id })}
                  title={`${label} (${hint})`}
                >
                  <Icon size={13.5} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className={`icon-btn ${prefs.focusMode ? 'is-active' : ''}`}
              onClick={toggleFocusMode}
              title={prefs.focusMode ? 'Exit Zen Focus Mode (⌘⇧F)' : 'Zen Focus Mode (⌘⇧F)'}
              aria-label="Toggle Zen Focus Mode"
            >
              {prefs.focusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            <div className="popover-anchor">
              <button
                type="button"
                className={`icon-btn ${showTypography ? 'is-active' : ''}`}
                onClick={() => setShowTypography((v) => !v)}
                title="Typography & Focus Options"
                aria-label="Typography and Focus Options"
              >
                <Type size={15} />
              </button>
              {showTypography && (
                <TypographyPopover
                  prefs={prefs}
                  onUpdatePrefs={updatePrefs}
                  onClose={() => setShowTypography(false)}
                />
              )}
            </div>

            <button
              type="button"
              className={`icon-btn ${inspectorOpen ? 'is-active' : ''}`}
              onClick={() => setInspectorOpen((v) => !v)}
              title="Post Metadata & Pipeline Info (⌘;)"
              aria-label="Toggle Post Metadata Inspector"
              disabled={!activePost}
            >
              <PanelRight size={16} />
            </button>
          </div>
        </header>

        {/* External File Conflict Banner */}
        {conflictPost && (
          <div className="conflict-banner" role="alert">
            <div className="conflict-banner-text">
              <AlertTriangle size={15} />
              <span>
                <strong>{conflictPost.filename}</strong> changed on disk outside Folio.
              </span>
            </div>
            <div className="conflict-banner-actions">
              <button
                type="button"
                className="btn-subtle"
                onClick={() => {
                  setActivePost(conflictPost);
                  setFrontmatter(conflictPost.frontmatter);
                  setContent(conflictPost.content);
                  setDocEpoch((n) => n + 1);
                  setConflictPost(null);
                  isDirtyRef.current = false;
                  setSaveStatus('saved');
                  showToast('Reloaded disk version');
                }}
              >
                Reload from disk
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void flushSave({ force: true })}
              >
                Overwrite disk with mine
              </button>
            </div>
          </div>
        )}

        {/* Canvas Body */}
        {loading ? (
          <div className="folio-empty-canvas">
            <p className="empty-subtitle">Opening your local workspace…</p>
          </div>
        ) : !activePost || !frontmatter ? (
          <div className="folio-empty-canvas">
            <div className="empty-card">
              <h1>A fresh sheet of paper</h1>
              <p className="empty-subtitle">
                Create a Markdown draft in <code>{config?.contentDir}</code> or point Folio at an existing folder of blog posts.
              </p>
              <div className="empty-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void handleCreatePost()}
                >
                  New Markdown Post
                </button>
                <button
                  type="button"
                  className="btn-subtle"
                  onClick={() => setShowFolderModal(true)}
                >
                  Choose Folder
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className={`canvas-panes view-${prefs.viewMode}`}>
            {/* Write Pane */}
            {prefs.viewMode !== 'preview' && (
              <div
                ref={editorScrollRef}
                className="editor-scroll-pane"
                onScroll={handleEditorScroll}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    editorRef.current?.focusEnd();
                  }
                }}
              >
                <div className="paper-column">
                  <div className={`doc-header ${prefs.focusDimming ? 'is-subtle-dim' : ''}`}>
                    <textarea
                      ref={titleRef}
                      className="doc-title-input"
                      rows={1}
                      value={frontmatter.title}
                      onChange={(e) =>
                        handleFrontmatterChange({
                          ...frontmatter,
                          title: e.target.value,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          editorRef.current?.focus();
                        }
                      }}
                      placeholder="Post Title"
                      aria-label="Post title"
                    />

                    <div className="doc-meta-strip">
                      <button
                        type="button"
                        className={`status-pill status-pill--${frontmatter.status}`}
                        onClick={() => setInspectorOpen(true)}
                        title="Edit post metadata (⌘;)"
                      >
                        <span className="status-dot" />
                        {frontmatter.status}
                      </button>

                      <span className="meta-sep">·</span>
                      <button
                        type="button"
                        className="doc-meta-btn"
                        onClick={() => setInspectorOpen(true)}
                      >
                        {formatEditorialDate(frontmatter.date)}
                      </button>

                      {frontmatter.tags.length > 0 && (
                        <>
                          <span className="meta-sep">·</span>
                          <div className="doc-meta-tags">
                            {frontmatter.tags.map((tag) => (
                              <span key={tag} className="doc-meta-tag">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </>
                      )}

                      <button
                        type="button"
                        className="doc-meta-edit"
                        onClick={() => setInspectorOpen((v) => !v)}
                      >
                        <SlidersHorizontal size={11.5} />
                        <span>Metadata</span>
                      </button>
                    </div>
                  </div>

                  <FocusEditor
                    ref={editorRef}
                    docKey={`${activePost.filename}:${docEpoch}`}
                    value={content}
                    onChange={handleContentChange}
                    onTypingActivity={handleTypingActivity}
                    onUploadImage={handleUploadImage}
                    scrollContainerRef={editorScrollRef}
                    focusDimming={prefs.focusDimming}
                    focusGranularity={prefs.focusGranularity}
                    typewriterMode={prefs.typewriterMode}
                  />
                </div>
              </div>
            )}

            {/* Preview Pane */}
            {prefs.viewMode !== 'write' && (
              <div ref={previewScrollRef} className="preview-scroll-pane">
                <div className="paper-column paper-column--preview">
                  <MarkdownPreview
                    frontmatter={frontmatter}
                    content={content}
                    compactHeader={prefs.viewMode === 'split'}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Status Bar */}
        <footer
          className="folio-statusbar"
          onMouseEnter={() => setChromeFaded(false)}
        >
          <div className="status-left">
            {activePost && (
              <>
                <button
                  type="button"
                  className={`save-indicator save-indicator--${saveStatus}`}
                  onClick={() => void flushSave({ force: false, silent: false })}
                  title="Click or press ⌘S to save"
                >
                  <span className="save-dot" />
                  <span>
                    {saveStatus === 'saving'
                      ? 'Saving…'
                      : saveStatus === 'dirty'
                        ? 'Unsaved'
                        : saveStatus === 'error'
                          ? 'Save issue'
                          : 'Saved'}
                  </span>
                </button>

                <span className="status-sep">·</span>
                <span>{liveStats.words.toLocaleString()} words</span>
                <span className="status-sep">·</span>
                <span>
                  {liveStats.readingTimeMinutes === 0
                    ? '0 min read'
                    : `${liveStats.readingTimeMinutes} min read`}
                </span>

                {prefs.wordGoal > 0 && (
                  <>
                    <span className="status-sep">·</span>
                    <div className="goal-meter" title={`${liveStats.words} of ${prefs.wordGoal} word goal`}>
                      <div className="goal-track">
                        <div className="goal-fill" style={{ width: `${goalProgress}%` }} />
                      </div>
                      <span>{goalProgress}%</span>
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          <div className="status-right">
            <div className={`status-toggle-group ${prefs.focusDimming ? 'is-active' : ''}`}>
              <button
                type="button"
                className={`status-toggle ${prefs.focusDimming ? 'is-active' : ''}`}
                aria-pressed={prefs.focusDimming}
                onClick={() => {
                  toggleFocusDimming();
                  editorRef.current?.focus();
                }}
                title="Toggle Focus Dimming (⌘⇧E)"
              >
                {prefs.focusDimming && <span className="status-toggle-dot" aria-hidden="true" />}
                <Focus size={13} />
                <span>Focus Dim</span>
              </button>
              {prefs.focusDimming && (
                <button
                  type="button"
                  className="status-granularity-chip"
                  onClick={() => {
                    cycleFocusGranularity();
                    editorRef.current?.focus();
                  }}
                  title="Switch between Paragraph and Sentence dimming"
                >
                  {prefs.focusGranularity === 'sentence' ? 'Sentence' : 'Paragraph'}
                </button>
              )}
            </div>

            <button
              type="button"
              className={`status-toggle ${prefs.typewriterMode ? 'is-active' : ''}`}
              aria-pressed={prefs.typewriterMode}
              onClick={() => {
                toggleTypewriterMode();
                editorRef.current?.focus();
              }}
              title="Toggle Typewriter Scroll (⌥⌘T)"
            >
              {prefs.typewriterMode && <span className="status-toggle-dot" aria-hidden="true" />}
              <AlignCenter size={13} />
              <span>Typewriter</span>
            </button>

            <button
              type="button"
              className="status-toggle"
              onClick={() => setShowShortcuts(true)}
              title="Keyboard Shortcuts (⌘/)"
            >
              <Keyboard size={13} />
            </button>
          </div>
        </footer>
      </div>

      {/* Right Metadata Inspector */}
      {activePost && frontmatter && (
        <div className={`inspector-slot ${inspectorOpen ? 'is-open' : 'is-closed'}`}>
          <MetadataInspector
            post={activePost}
            frontmatter={frontmatter}
            allTags={allWorkspaceTags}
            assets={assets}
            onChangeFrontmatter={handleFrontmatterChange}
            onRenameFile={handleRenameFile}
            onUploadImage={handleUploadImage}
            onInsertAsset={(asset) => {
              const alt = asset.filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
              editorRef.current?.insertMarkdown(`![${alt}](${asset.relativePath})`);
              showToast(`Inserted ${asset.relativePath}`);
            }}
            onDeleteAsset={handleDeleteAsset}
            onClose={() => setInspectorOpen(false)}
          />
        </div>
      )}

      {/* Modals */}
      {showFolderModal && config && (
        <FolderSwitcherModal
          config={config}
          onSelectFolder={handleSwitchFolder}
          onClose={() => setShowFolderModal(false)}
        />
      )}

      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}

      {showQuickSwitcher && (
        <QuickSwitcherModal
          posts={posts}
          activeFilename={activePost?.filename ?? null}
          onSelectPost={(name) => void openPost(name)}
          onCreatePostWithTitle={(title) => void handleCreatePost(title)}
          onClose={() => setShowQuickSwitcher(false)}
        />
      )}

      {/* Quiet editorial toast */}
      {toast && (
        <div className="folio-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
