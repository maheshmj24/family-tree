import type { ProjectData } from '../types/project';
import type { StorageProvider } from '../types/storage';
import {
  createNewProject,
  deletePhotoFile,
  initializeProject,
  loadPhotoFile,
  savePhotoFile,
  saveProject,
} from './storage';

export class LocalStorageProvider implements StorageProvider {
  async loadProject(): Promise<ProjectData> {
    try {
      return await initializeProject();
    } catch {
      return createNewProject();
    }
  }

  async saveProject(data: ProjectData): Promise<void> {
    await saveProject(data);
  }

  async loadPhoto(filename: string): Promise<string | null> {
    try {
      const url = await loadPhotoFile(filename);
      return url || null;
    } catch {
      return null;
    }
  }

  async savePhoto(filename: string, blob: Blob): Promise<string> {
    return await savePhotoFile(blob, filename);
  }

  async deletePhoto(filename: string): Promise<void> {
    await deletePhotoFile(filename);
  }

  isAvailable(): boolean {
    return 'showDirectoryPicker' in window;
  }
}
