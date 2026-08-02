export type GitHubFileResponse = {
  content: string;
  sha: string;
  encoding: 'base64';
  size: number;
  name: string;
  path: string;
};

export type GitHubCommitResponse = {
  content: { sha: string };
  commit: { html_url: string };
};

type CacheEntry = {
  sha: string;
  content: string;
  etag?: string;
};

type BinaryCacheEntry = {
  sha: string;
  content: Buffer;
  etag?: string;
};

const cache = new Map<string, CacheEntry>();
const binaryCache = new Map<string, BinaryCacheEntry>();
const MAX_BINARY_CACHE_ENTRIES = 100;

function cacheBinary(path: string, entry: BinaryCacheEntry): void {
  binaryCache.delete(path);
  binaryCache.set(path, entry);

  const oldestPath = binaryCache.keys().next().value as string | undefined;
  if (binaryCache.size > MAX_BINARY_CACHE_ENTRIES && oldestPath) {
    binaryCache.delete(oldestPath);
  }
}

function getEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getConfig() {
  return {
    token: getEnvVar('GITHUB_PAT'),
    owner: getEnvVar('GITHUB_REPO_OWNER'),
    repo: getEnvVar('GITHUB_REPO_NAME'),
    branch: process.env.GITHUB_REPO_BRANCH || 'main',
  };
}

function getBaseUrl(): string {
  const { owner, repo } = getConfig();
  return `https://api.github.com/repos/${owner}/${repo}/contents`;
}

function getHeaders(): Record<string, string> {
  const { token } = getConfig();
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github.v3+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function getFile(
  path: string,
): Promise<{ content: string; sha: string } | null> {
  const { branch } = getConfig();
  const url = `${getBaseUrl()}/${path}?ref=${branch}`;

  const cached = cache.get(path);
  const headers: Record<string, string> = { ...getHeaders() };
  if (cached?.etag) {
    headers['If-None-Match'] = cached.etag;
  }

  const response = await fetch(url, { headers });

  if (response.status === 304 && cached) {
    return { content: cached.content, sha: cached.sha };
  }

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API error (${response.status}): ${errorBody}`);
  }

  const data = (await response.json()) as GitHubFileResponse;
  const content = Buffer.from(data.content, 'base64').toString('utf-8');

  cache.set(path, {
    sha: data.sha,
    content,
    etag: response.headers.get('etag') || undefined,
  });

  return { content, sha: data.sha };
}

export async function getBinaryFile(
  path: string,
): Promise<{ content: Buffer; sha: string } | null> {
  const { branch } = getConfig();
  const url = `${getBaseUrl()}/${path}?ref=${branch}`;

  const cached = binaryCache.get(path);
  const headers: Record<string, string> = { ...getHeaders() };
  if (cached?.etag) {
    headers['If-None-Match'] = cached.etag;
  }

  const response = await fetch(url, { headers });

  if (response.status === 304 && cached) {
    return { content: cached.content, sha: cached.sha };
  }

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API error (${response.status}): ${errorBody}`);
  }

  const data = (await response.json()) as GitHubFileResponse;
  const content = Buffer.from(data.content, 'base64');

  cacheBinary(path, {
    sha: data.sha,
    content,
    etag: response.headers.get('etag') || undefined,
  });

  return { content, sha: data.sha };
}

export async function putFile(
  path: string,
  content: string,
  message: string,
): Promise<{ sha: string; commitUrl: string }> {
  const { branch } = getConfig();
  const url = `${getBaseUrl()}/${path}`;

  // Get current sha for update (last-write-wins)
  let sha: string | undefined;
  try {
    const existing = await getFile(path);
    if (existing) {
      sha = existing.sha;
    }
  } catch {
    // File doesn't exist, creating new
  }

  const body: Record<string, string> = {
    message,
    content: Buffer.from(content, 'utf-8').toString('base64'),
    branch,
  };
  if (sha) {
    body.sha = sha;
  }

  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...getHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (response.status === 409 && sha) {
    // Conflict: file changed since we read it. Retry once with fresh sha.
    const fresh = await getFile(path);
    if (fresh) {
      body.sha = fresh.sha;
      const retry = await fetch(url, {
        method: 'PUT',
        headers: { ...getHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!retry.ok) {
        const errorBody = await retry.text();
        throw new Error(
          `GitHub API error on retry (${retry.status}): ${errorBody}`,
        );
      }
      const retryData = (await retry.json()) as GitHubCommitResponse;
      cache.set(path, {
        sha: retryData.content.sha,
        content,
      });
      return {
        sha: retryData.content.sha,
        commitUrl: retryData.commit.html_url,
      };
    }
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API error (${response.status}): ${errorBody}`);
  }

  const data = (await response.json()) as GitHubCommitResponse;
  cache.set(path, { sha: data.content.sha, content });

  return { sha: data.content.sha, commitUrl: data.commit.html_url };
}

export async function putBinaryFile(
  path: string,
  content: Buffer,
  message: string,
): Promise<{ sha: string; commitUrl: string }> {
  const { branch } = getConfig();
  const url = `${getBaseUrl()}/${path}`;

  // Get current sha for update
  let sha: string | undefined;
  try {
    const existing = await getBinaryFile(path);
    if (existing) {
      sha = existing.sha;
    }
  } catch {
    // File doesn't exist
  }

  const body: Record<string, string> = {
    message,
    content: content.toString('base64'),
    branch,
  };
  if (sha) {
    body.sha = sha;
  }

  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...getHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API error (${response.status}): ${errorBody}`);
  }

  const data = (await response.json()) as GitHubCommitResponse;
  cacheBinary(path, { sha: data.content.sha, content });
  return { sha: data.content.sha, commitUrl: data.commit.html_url };
}

export async function deleteFile(path: string, message: string): Promise<void> {
  const { branch } = getConfig();
  const url = `${getBaseUrl()}/${path}`;

  // Need current sha to delete
  const existing = await getFile(path);
  if (!existing) {
    return; // Already deleted
  }

  const response = await fetch(url, {
    method: 'DELETE',
    headers: { ...getHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      sha: existing.sha,
      branch,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API error (${response.status}): ${errorBody}`);
  }

  cache.delete(path);
  binaryCache.delete(path);
}
