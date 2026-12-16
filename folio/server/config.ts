import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import type { WorkspaceConfig } from '../shared/types.js';

const PROJECT_ROOT = process.cwd();
const CONFIG_FILE = path.join(PROJECT_ROOT, '.folio-config.json');
const DEFAULT_CONTENT_DIR = path.join(PROJECT_ROOT, 'posts');

interface StoredConfig {
  contentDir: string;
  recentDirs: string[];
  seededDefaultDir?: boolean;
}

export function expandUserPath(inputPath: string): string {
  const trimmed = inputPath.trim();
  if (trimmed === '~') {
    return os.homedir();
  }
  if (trimmed.startsWith('~/')) {
    return path.join(os.homedir(), trimmed.slice(2));
  }
  return path.resolve(trimmed);
}

async function readStoredConfig(): Promise<StoredConfig> {
  try {
    const raw = await fs.readFile(CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredConfig>;
    const contentDir =
      typeof parsed.contentDir === 'string' && parsed.contentDir.trim()
        ? expandUserPath(parsed.contentDir)
        : DEFAULT_CONTENT_DIR;
    const recentDirs = Array.isArray(parsed.recentDirs)
      ? parsed.recentDirs.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
      : [DEFAULT_CONTENT_DIR];
    return {
      contentDir,
      recentDirs: dedupeDirs([contentDir, ...recentDirs, DEFAULT_CONTENT_DIR]),
      seededDefaultDir: Boolean(parsed.seededDefaultDir),
    };
  } catch {
    return {
      contentDir: DEFAULT_CONTENT_DIR,
      recentDirs: [DEFAULT_CONTENT_DIR],
      seededDefaultDir: false,
    };
  }
}

async function writeStoredConfig(config: StoredConfig): Promise<void> {
  const tmpPath = `${CONFIG_FILE}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmpPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  await fs.rename(tmpPath, CONFIG_FILE);
}

function dedupeDirs(dirs: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const dir of dirs) {
    const resolved = expandUserPath(dir);
    if (!seen.has(resolved)) {
      seen.add(resolved);
      result.push(resolved);
    }
  }
  return result.slice(0, 8);
}

export async function ensureDirectoryExists(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function getWorkspaceConfig(): Promise<WorkspaceConfig & { seededDefaultDir: boolean }> {
  const envDir = process.env.CONTENT_DIR?.trim();
  const stored = await readStoredConfig();
  const contentDir = envDir ? expandUserPath(envDir) : stored.contentDir;
  await ensureDirectoryExists(contentDir);
  const assetsDir = path.join(contentDir, 'assets');

  return {
    contentDir,
    assetsDir,
    defaultContentDir: DEFAULT_CONTENT_DIR,
    recentDirs: dedupeDirs([contentDir, ...stored.recentDirs, DEFAULT_CONTENT_DIR]),
    seededDefaultDir: Boolean(stored.seededDefaultDir),
  };
}

export async function setContentDirectory(
  targetDir: string,
  createIfMissing = false
): Promise<WorkspaceConfig> {
  const resolved = expandUserPath(targetDir);

  if (createIfMissing) {
    await ensureDirectoryExists(resolved);
  } else {
    const stat = await fs.stat(resolved).catch(() => null);
    if (!stat || !stat.isDirectory()) {
      throw new Error(`Directory does not exist: ${resolved}`);
    }
  }

  const stored = await readStoredConfig();
  const updated: StoredConfig = {
    contentDir: resolved,
    recentDirs: dedupeDirs([resolved, ...stored.recentDirs, DEFAULT_CONTENT_DIR]),
    seededDefaultDir: stored.seededDefaultDir,
  };
  await writeStoredConfig(updated);

  return {
    contentDir: resolved,
    assetsDir: path.join(resolved, 'assets'),
    defaultContentDir: DEFAULT_CONTENT_DIR,
    recentDirs: updated.recentDirs,
  };
}

export async function markDefaultSeeded(): Promise<void> {
  const stored = await readStoredConfig();
  if (!stored.seededDefaultDir) {
    await writeStoredConfig({
      ...stored,
      seededDefaultDir: true,
    });
  }
}

export function getDefaultContentDir(): string {
  return DEFAULT_CONTENT_DIR;
}
