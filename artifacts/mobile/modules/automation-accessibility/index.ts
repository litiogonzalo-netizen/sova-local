/**
 * JS bridge to the native Android AccessibilityService that performs real,
 * on-screen automation (tap, type, swipe, scroll, back/home/recents) in ANY
 * app — the same mechanism apps like sova.ayconic.io use.
 *
 * This module only exists natively once this project is compiled OUTSIDE
 * Replit into a dev-client or release APK (see native-scaffold/README.md).
 * Inside Expo Go / Replit's preview, `requireOptionalNativeModule` returns
 * null and every export here safely no-ops / returns a "not available"
 * result instead of crashing — the app always tells the truth about
 * whether an action actually happened.
 */
import { EventEmitter, requireOptionalNativeModule, type EventSubscription } from "expo-modules-core";

export type ScreenStateEvent = {
  packageName: string | null;
  className: string | null;
};

export type ScreenNode = {
  text: string;
  desc: string;
  id: string;
  className: string;
  clickable: boolean;
  editable: boolean;
  scrollable: boolean;
  x: number;
  y: number;
};

export type AutomationCommand =
  | { type: "CLICK_TEXT"; value: string }
  | { type: "CLICK_XY"; x: number; y: number }
  | { type: "TYPE"; value: string }
  | { type: "SCROLL"; direction: "UP" | "DOWN" }
  | { type: "SWIPE"; x1: number; y1: number; x2: number; y2: number; durationMs?: number }
  | { type: "BACK" }
  | { type: "HOME" }
  | { type: "RECENTS" };

type NativeAutomationModule = {
  isServiceEnabled(): boolean;
  openAccessibilitySettings(): void;
  getScreenSnapshot(): string;
  performCommand(commandJson: string): boolean;
  launchApp(packageName: string): boolean;
};

const NativeAutomation = requireOptionalNativeModule<NativeAutomationModule>("AutomationAccessibility");

/** True only inside a real native build that includes this module (never true in Expo Go / Replit preview). */
export const isAvailable = NativeAutomation !== null;

/** True once the user has manually enabled Sova Local under Ajustes → Accesibilidad. */
export function isServiceEnabled(): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.isServiceEnabled();
  } catch {
    return false;
  }
}

/** Deep-links into Android's Accessibility settings screen so the user can flip the switch. */
export function openAccessibilitySettings(): void {
  NativeAutomation?.openAccessibilitySettings();
}

/** Reads the real, current on-screen accessibility node tree (text, bounds, clickable, etc). */
export function getScreenSnapshot(): ScreenNode[] {
  if (!NativeAutomation) return [];
  try {
    const parsed = JSON.parse(NativeAutomation.getScreenSnapshot());
    return Array.isArray(parsed) ? (parsed as ScreenNode[]) : [];
  } catch {
    return [];
  }
}

/** Executes one atomic, real device-level automation command. Returns whether it actually ran. */
export function performCommand(command: AutomationCommand): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.performCommand(JSON.stringify(command));
  } catch {
    return false;
  }
}

/** Launches another app by its Android package name (foreground, real Intent). */
export function launchApp(packageName: string): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.launchApp(packageName);
  } catch {
    return false;
  }
}

const emitter = NativeAutomation
  ? (new (EventEmitter as new (module: unknown) => unknown)(NativeAutomation) as {
      addListener: (
        event: "onScreenState",
        listener: (payload: ScreenStateEvent) => void,
      ) => EventSubscription;
    })
  : null;

/** Fires every time the foreground app/screen changes, straight from the accessibility service. */
export function addScreenStateListener(listener: (event: ScreenStateEvent) => void) {
  return emitter?.addListener("onScreenState", listener) ?? null;
}
