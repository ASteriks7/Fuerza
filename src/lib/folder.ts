import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './alerts';

// Carpeta elegida por la persona (APK): plugin nativo propio (FolderPlugin.java).

interface FolderPlugin {
  pick(): Promise<{ uri: string; name: string }>;
  check(opts: { uri: string }): Promise<{ ok: boolean }>;
  write(opts: { uri: string; path: string; data: string; mime?: string }): Promise<{ name: string }>;
}

const Folder = registerPlugin<FolderPlugin>('Folder');

export const folderSupported = isNativeApp;

export async function pickFolder(): Promise<{ uri: string; name: string } | undefined> {
  try {
    return await Folder.pick();
  } catch (e) {
    if ((e as { code?: string }).code === 'CANCELLED') return undefined;
    throw e;
  }
}

export async function folderOk(uri: string): Promise<boolean> {
  try {
    return (await Folder.check({ uri })).ok;
  } catch {
    return false;
  }
}

export async function writeInFolder(uri: string, path: string, data: string, mime = 'application/octet-stream'): Promise<void> {
  await Folder.write({ uri, path, data, mime });
}
