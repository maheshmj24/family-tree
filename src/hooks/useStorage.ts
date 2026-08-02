import { isHostedMode } from '../config/mode';
import { GitHubStorageProvider } from '../db/github-storage-provider';
import { LocalStorageProvider } from '../db/local-storage-provider';
import type { StorageProvider } from '../types/storage';

const storageProvider: StorageProvider = isHostedMode
  ? new GitHubStorageProvider()
  : new LocalStorageProvider();

export function getStorageProvider(): StorageProvider {
  return storageProvider;
}

export function useStorage(): StorageProvider {
  return storageProvider;
}
