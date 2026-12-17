export type PostStatus = 'draft' | 'ready' | 'published';

export interface PostFrontmatter {
  title: string;
  slug: string;
  date: string;
  updated?: string;
  status: PostStatus;
  tags: string[];
  description: string;
  extra: Record<string, unknown>;
}

export interface PostSummary {
  filename: string;
  path: string;
  frontmatter: PostFrontmatter;
  excerpt: string;
  wordCount: number;
  readingTimeMinutes: number;
  mtimeMs: number;
  createdAtMs: number;
}

export interface PostDocument extends PostSummary {
  content: string;
  raw: string;
  assetsUsed: string[];
  missingAssets: string[];
}

export interface SavePostPayload {
  frontmatter: PostFrontmatter;
  content: string;
  expectedMtimeMs?: number;
  force?: boolean;
}

export interface CreatePostPayload {
  title?: string;
  slug?: string;
  status?: PostStatus;
  tags?: string[];
  description?: string;
  content?: string;
}

export interface WorkspaceConfig {
  contentDir: string;
  assetsDir: string;
  defaultContentDir: string;
  recentDirs: string[];
}

export interface BrowseDirectoryItem {
  name: string;
  path: string;
  hasMarkdown: boolean;
}

export interface BrowseResult {
  currentPath: string;
  parentPath: string | null;
  homePath: string;
  directories: BrowseDirectoryItem[];
}

export interface AssetInfo {
  filename: string;
  relativePath: string;
  url: string;
  sizeBytes: number;
  mtimeMs: number;
}

export type ViewMode = 'write' | 'split' | 'preview';
export type ThemeMode = 'light' | 'dark' | 'system';
export type FontFamily = 'serif' | 'sans' | 'mono';
export type FontSize = 'sm' | 'md' | 'lg';
export type MeasureWidth = 'narrow' | 'medium' | 'wide';
export type FocusGranularity = 'paragraph' | 'sentence';

export interface EditorPreferences {
  theme: ThemeMode;
  fontFamily: FontFamily;
  fontSize: FontSize;
  measure: MeasureWidth;
  viewMode: ViewMode;
  focusMode: boolean;
  focusDimming: boolean;
  focusGranularity: FocusGranularity;
  typewriterMode: boolean;
  wordGoal: number;
}
