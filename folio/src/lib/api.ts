import type {
  AssetInfo,
  BrowseResult,
  CreatePostPayload,
  PostDocument,
  PostSummary,
  SavePostPayload,
  WorkspaceConfig,
} from '../../shared/types';

export class ConflictError extends Error {
  diskPost: PostDocument;

  constructor(message: string, diskPost: PostDocument) {
    super(message);
    this.name = 'ConflictError';
    this.diskPost = diskPost;
  }
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 409 && data?.details?.code === 'EXTERNAL_CONFLICT' && data?.details?.diskPost) {
      throw new ConflictError(data.error || 'File changed externally on disk', data.details.diskPost);
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchConfig(): Promise<WorkspaceConfig> {
  const res = await fetch('/api/config');
  return handleJson<WorkspaceConfig>(res);
}

export async function updateContentDir(
  contentDir: string,
  createIfMissing = false
): Promise<WorkspaceConfig> {
  const res = await fetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentDir, createIfMissing }),
  });
  return handleJson<WorkspaceConfig>(res);
}

export async function browseDirectory(dirPath?: string): Promise<BrowseResult> {
  const query = dirPath ? `?path=${encodeURIComponent(dirPath)}` : '';
  const res = await fetch(`/api/fs/browse${query}`);
  return handleJson<BrowseResult>(res);
}

export async function createDirectory(
  parentPath: string,
  name: string
): Promise<{ path: string; name: string }> {
  const res = await fetch('/api/fs/mkdir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ parentPath, name }),
  });
  return handleJson<{ path: string; name: string }>(res);
}

export async function fetchPosts(): Promise<{ posts: PostSummary[]; contentDir: string }> {
  const res = await fetch('/api/posts');
  return handleJson<{ posts: PostSummary[]; contentDir: string }>(res);
}

export async function fetchPost(filename: string): Promise<PostDocument> {
  const res = await fetch(`/api/posts/${encodeURIComponent(filename)}`);
  const data = await handleJson<{ post: PostDocument }>(res);
  return data.post;
}

export async function createNewPost(payload: CreatePostPayload = {}): Promise<PostDocument> {
  const res = await fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await handleJson<{ post: PostDocument }>(res);
  return data.post;
}

export async function savePostToDisk(
  filename: string,
  payload: SavePostPayload
): Promise<PostDocument> {
  const res = await fetch(`/api/posts/${encodeURIComponent(filename)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await handleJson<{ post: PostDocument }>(res);
  return data.post;
}

export async function renamePostOnDisk(
  filename: string,
  newName: string,
  syncSlug = true
): Promise<PostDocument> {
  const res = await fetch(`/api/posts/${encodeURIComponent(filename)}/rename`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ newName, syncSlug }),
  });
  const data = await handleJson<{ post: PostDocument }>(res);
  return data.post;
}

export async function duplicatePostOnDisk(filename: string): Promise<PostDocument> {
  const res = await fetch(`/api/posts/${encodeURIComponent(filename)}/duplicate`, {
    method: 'POST',
  });
  const data = await handleJson<{ post: PostDocument }>(res);
  return data.post;
}

export async function deletePostOnDisk(filename: string): Promise<void> {
  const res = await fetch(`/api/posts/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
  });
  await handleJson<{ deleted: boolean }>(res);
}

export async function fetchAssets(): Promise<AssetInfo[]> {
  const res = await fetch('/api/assets');
  const data = await handleJson<{ assets: AssetInfo[] }>(res);
  return data.assets;
}

export async function uploadImageAsset(
  file: File,
  slugHint?: string
): Promise<AssetInfo> {
  const res = await fetch('/api/assets', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'image/png',
      'X-Filename': encodeURIComponent(file.name || 'image.png'),
      ...(slugHint ? { 'X-Slug-Hint': encodeURIComponent(slugHint) } : {}),
    },
    body: file,
  });
  const data = await handleJson<{ asset: AssetInfo }>(res);
  return data.asset;
}

export async function deleteAssetOnDisk(filename: string): Promise<void> {
  const res = await fetch(`/api/assets/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
  });
  await handleJson<{ deleted: boolean }>(res);
}
