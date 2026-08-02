import type { ProjectData } from '../types/project';
import type { StorageProvider } from '../types/storage';

export class GitHubStorageProvider implements StorageProvider {
  private cachedProject: ProjectData | null = null;

  async loadProject(): Promise<ProjectData> {
    const response = await fetch('/api/tree');
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to load family tree');
    }
    const result = await response.json();
    this.cachedProject = result.data;
    return result.data;
  }

  async saveProject(data: ProjectData): Promise<void> {
    const response = await fetch('/api/tree', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to save family tree');
    }
    this.cachedProject = data;
  }

  async loadPhoto(filename: string): Promise<string | null> {
    try {
      const response = await fetch(
        `/api/photos/${encodeURIComponent(filename)}`,
      );
      if (!response.ok) {
        return null;
      }
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  async savePhoto(filename: string, blob: Blob): Promise<string> {
    const response = await fetch(
      `/api/photos/${encodeURIComponent(filename)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'image/webp' },
        body: blob,
      },
    );
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to upload photo');
    }
    const result = await response.json();
    return `photos/${result.filename}`;
  }

  async deletePhoto(filename: string): Promise<void> {
    const response = await fetch(
      `/api/photos/${encodeURIComponent(filename)}`,
      {
        method: 'DELETE',
      },
    );
    if (!response.ok && response.status !== 404) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to delete photo');
    }
  }

  isAvailable(): boolean {
    return true; // Always available when in hosted mode (auth is handled by SWA)
  }
}
