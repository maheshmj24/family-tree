import type { ProjectData } from './project';

export interface StorageProvider {
  loadProject(): Promise<ProjectData>;
  saveProject(data: ProjectData): Promise<void>;
  loadPhoto(filename: string): Promise<string | null>;
  savePhoto(filename: string, blob: Blob): Promise<string>;
  deletePhoto(filename: string): Promise<void>;
  isAvailable(): boolean;
}

export type GitHubFileMetadata = {
  sha: string;
  path: string;
  lastFetched: number;
};
