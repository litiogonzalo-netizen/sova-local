/**
 * Tracks which local models the user has actually downloaded to the
 * device, and drives real download progress. State (installed ids, active
 * model id) is persisted so it survives app restarts.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

import { FREE_MODELS, UNCENSORED_MODELS, type ModelInfo } from "@/lib/modelCatalog";
import {
  deleteModel,
  downloadModel,
  isModelDownloaded,
  type DownloadHandle,
} from "@/lib/modelDownloader";

const STORAGE_KEY = "sova_models_settings_v1";
const ALL_MODELS = [...FREE_MODELS, ...UNCENSORED_MODELS];

type DownloadState = {
  fraction: number;
  bytesWritten: number;
  totalBytes: number;
  handle: DownloadHandle;
};

type ModelsContextValue = {
  installedIds: string[];
  activeModelId: string | null;
  downloads: Record<string, DownloadState>;
  isInstalled: (id: string) => boolean;
  startDownload: (model: ModelInfo) => Promise<void>;
  cancelDownload: (model: ModelInfo) => Promise<void>;
  removeModel: (model: ModelInfo) => Promise<void>;
  setActiveModel: (id: string) => void;
};

const ModelsContext = createContext<ModelsContextValue | undefined>(undefined);

export function ModelsProvider({ children }: { children: React.ReactNode }) {
  const [installedIds, setInstalledIds] = useState<string[]>([]);
  const [activeModelId, setActiveModelIdState] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<Record<string, DownloadState>>({});

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      const saved = raw ? JSON.parse(raw) : {};
      const stillPresent: string[] = [];
      for (const model of ALL_MODELS) {
        const exists = await isModelDownloaded(model).catch(() => false);
        if (exists) stillPresent.push(model.id);
      }
      setInstalledIds(stillPresent);
      if (saved.activeModelId && stillPresent.includes(saved.activeModelId)) {
        setActiveModelIdState(saved.activeModelId);
      }
    })();
  }, []);

  const persist = useCallback((next: { installedIds?: string[]; activeModelId?: string | null }) => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const prev = raw ? JSON.parse(raw) : {};
        return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...next }));
      })
      .catch(() => {});
  }, []);

  const isInstalled = useCallback((id: string) => installedIds.includes(id), [installedIds]);

  const startDownload = useCallback(async (model: ModelInfo) => {
    try {
      const { handle } = await downloadModel(model, (fraction, bytesWritten, totalBytes) => {
        setDownloads((prev) => ({
          ...prev,
          [model.id]: { fraction, bytesWritten, totalBytes, handle },
        }));
      });
      setDownloads((prev) => {
        const next = { ...prev };
        delete next[model.id];
        return next;
      });
      setInstalledIds((prev) => {
        const next = prev.includes(model.id) ? prev : [...prev, model.id];
        persist({ installedIds: next });
        return next;
      });
    } catch {
      setDownloads((prev) => {
        const next = { ...prev };
        delete next[model.id];
        return next;
      });
      throw new Error("La descarga se interrumpió");
    }
  }, [persist]);

  const cancelDownload = useCallback(async (model: ModelInfo) => {
    const state = downloads[model.id];
    if (state) await state.handle.cancel();
    setDownloads((prev) => {
      const next = { ...prev };
      delete next[model.id];
      return next;
    });
  }, [downloads]);

  const removeModel = useCallback(async (model: ModelInfo) => {
    await deleteModel(model);
    setInstalledIds((prev) => {
      const next = prev.filter((id) => id !== model.id);
      persist({ installedIds: next });
      return next;
    });
    setActiveModelIdState((prev) => (prev === model.id ? null : prev));
  }, [persist]);

  const setActiveModel = useCallback((id: string) => {
    setActiveModelIdState(id);
    persist({ activeModelId: id });
  }, [persist]);

  return (
    <ModelsContext.Provider
      value={{
        installedIds,
        activeModelId,
        downloads,
        isInstalled,
        startDownload,
        cancelDownload,
        removeModel,
        setActiveModel,
      }}
    >
      {children}
    </ModelsContext.Provider>
  );
}

export function useModels() {
  const ctx = useContext(ModelsContext);
  if (!ctx) throw new Error("useModels must be used within a ModelsProvider");
  return ctx;
}
