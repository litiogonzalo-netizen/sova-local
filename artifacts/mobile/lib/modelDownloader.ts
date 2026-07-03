/**
 * Real, on-device model downloader. Uses expo-file-system (Expo Go
 * compatible, no native module needed) to perform a genuine HTTP GET
 * against the Hugging Face URL and write the bytes to the app's private
 * document storage, with real byte-for-byte progress — no simulated
 * progress bars.
 *
 * NOTE: downloading the file is the part that's fully real and works
 * today. Actually running inference on the downloaded .gguf requires a
 * native llama.cpp/JNI bridge (see native-scaffold/README.md) that Expo Go
 * cannot execute — this module never claims otherwise.
 */

import * as FileSystem from "expo-file-system/legacy";

import type { ModelInfo } from "./modelCatalog";

const MODELS_DIR = FileSystem.documentDirectory + "models/";

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(MODELS_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(MODELS_DIR, { intermediates: true });
  }
}

export function modelFilePath(model: ModelInfo): string {
  return MODELS_DIR + model.filename;
}

export async function isModelDownloaded(model: ModelInfo): Promise<boolean> {
  const info = await FileSystem.getInfoAsync(modelFilePath(model));
  return info.exists;
}

export async function deleteModel(model: ModelInfo): Promise<void> {
  const path = modelFilePath(model);
  const info = await FileSystem.getInfoAsync(path);
  if (info.exists) await FileSystem.deleteAsync(path, { idempotent: true });
}

export type DownloadHandle = {
  cancel: () => Promise<void>;
};

/**
 * Starts a real download. Calls onProgress(fraction 0..1, bytesWritten,
 * totalBytes) as real chunks arrive. Resolves with the local file path.
 */
export async function downloadModel(
  model: ModelInfo,
  onProgress: (fraction: number, bytesWritten: number, totalBytes: number) => void,
): Promise<{ path: string; handle: DownloadHandle }> {
  await ensureDir();
  const targetPath = modelFilePath(model);

  const resumable = FileSystem.createDownloadResumable(
    model.downloadUrl,
    targetPath,
    {},
    (progress) => {
      const total = progress.totalBytesExpectedToWrite || 1;
      onProgress(progress.totalBytesWritten / total, progress.totalBytesWritten, total);
    },
  );

  const handle: DownloadHandle = {
    cancel: async () => {
      await resumable.cancelAsync().catch(() => {});
    },
  };

  const result = await resumable.downloadAsync();
  if (!result) throw new Error("La descarga se canceló o falló");
  return { path: result.uri, handle };
}
