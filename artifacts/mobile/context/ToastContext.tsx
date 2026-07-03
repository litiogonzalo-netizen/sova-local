/**
 * Lightweight "flash" toast system used to surface permission requests and
 * quick status messages without blocking the UI — matches the requirement
 * that permission prompts and status updates appear as transient flash
 * messages instead of modal dialogs.
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Linking } from "react-native";

import { registerToastHandlers } from "@/lib/toastBridge";

export type ToastAction = {
  label: string;
  onPress: () => void;
};

export type ToastPayload = {
  id: string;
  message: string;
  action?: ToastAction;
};

type ToastContextValue = {
  toast: ToastPayload | null;
  showToast: (message: string, action?: ToastAction) => void;
  showSettingsToast: (message: string) => void;
  dismissToast: () => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    setToast(null);
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const showToast = useCallback(
    (message: string, action?: ToastAction) => {
      if (timer.current) clearTimeout(timer.current);
      const id = Date.now().toString();
      setToast({ id, message, action });
      timer.current = setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 5000);
    },
    [],
  );

  const showSettingsToast = useCallback(
    (message: string) => {
      showToast(message, {
        label: "Abrir ajustes",
        onPress: () => Linking.openSettings(),
      });
    },
    [showToast],
  );

  useEffect(() => {
    registerToastHandlers(showToast, showSettingsToast);
  }, [showToast, showSettingsToast]);

  return (
    <ToastContext.Provider value={{ toast, showToast, showSettingsToast, dismissToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
