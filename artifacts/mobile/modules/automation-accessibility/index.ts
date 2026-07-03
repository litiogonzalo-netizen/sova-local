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
  | { type: "TYPE_AND_SUBMIT"; value: string }
  | { type: "SCROLL"; direction: "UP" | "DOWN" }
  | { type: "SWIPE"; x1: number; y1: number; x2: number; y2: number; durationMs?: number }
  | { type: "SWIPE_DIRECTION"; direction: "UP" | "DOWN" | "LEFT" | "RIGHT" }
  | { type: "BACK" }
  | { type: "HOME" }
  | { type: "RECENTS" };

export type SystemSettingsScreen = "storage" | "apps" | "battery" | "default";

/**
 * Rigid JSON action schema meant to be the actual contract with a future
 * on-device LLM (see native-scaffold/README.md § LlamaBridge): the model
 * emits exactly one of these per turn, never conversational text. This
 * layer translates it into the lower-level AutomationCommand primitives
 * above, which already work against the real accessibility service.
 */
export type AgentAction =
  | { action: "OPEN_APP"; package_name: string }
  | { action: "CLICK"; target_text?: string; coordinates_xy?: [number, number] }
  | { action: "WRITE"; target_text?: string; text_to_write: string }
  | { action: "SWIPE"; swipe_direction: "UP" | "DOWN" | "LEFT" | "RIGHT" }
  | { action: "WAIT"; wait_ms?: number }
  | { action: "HOME" }
  | { action: "INSTALL_APP"; package_name: string }
  | { action: "UNINSTALL_APP"; package_name: string }
  | { action: "TASK_FINISHED" };

type NativeAutomationModule = {
  isServiceEnabled(): boolean;
  openAccessibilitySettings(): void;
  getScreenSnapshot(): string;
  performCommand(commandJson: string): boolean;
  launchApp(packageName: string): boolean;
  isPausedByUserTouch(): boolean;
  openPlayStoreListing(packageName: string): boolean;
  requestUninstall(packageName: string): boolean;
  openSystemSettings(screen: SystemSettingsScreen): boolean;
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

/**
 * Opens the real Play Store listing for a package. Android never lets a
 * regular app silently install another one — the "Instalar" tap has to
 * happen on Play Store's own screen, same as for a human. Once there, the
 * automation loop can locate and tap that button with CLICK_TEXT if the
 * Accessibility service is enabled.
 */
export function openPlayStoreListing(packageName: string): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.openPlayStoreListing(packageName);
  } catch {
    return false;
  }
}

/**
 * Triggers Android's own uninstall confirmation dialog for a package. That
 * system dialog cannot be skipped by any app — but once it's showing, the
 * automation loop can tap its "Desinstalar"/"OK" button for the user.
 */
export function requestUninstall(packageName: string): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.requestUninstall(packageName);
  } catch {
    return false;
  }
}

/** Deep-links into Android's own storage/apps/battery settings screens. */
export function openSystemSettings(screen: SystemSettingsScreen): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.openSystemSettings(screen);
  } catch {
    return false;
  }
}

/**
 * True while the real human just touched the screen themselves (detected by
 * the accessibility service via TYPE_TOUCH_INTERACTION_START/END). This is
 * the emergency-stop signal: the automation loop must check this every step
 * and halt immediately if a real person is interacting manually.
 */
export function isPausedByUserTouch(): boolean {
  if (!NativeAutomation) return false;
  try {
    return NativeAutomation.isPausedByUserTouch();
  } catch {
    return false;
  }
}

/** Translates the rigid JSON agent-action schema into real device commands. */
export function performAgentAction(action: AgentAction): boolean {
  switch (action.action) {
    case "OPEN_APP":
      return launchApp(action.package_name);
    case "CLICK":
      if (action.coordinates_xy) {
        return performCommand({ type: "CLICK_XY", x: action.coordinates_xy[0], y: action.coordinates_xy[1] });
      }
      return performCommand({ type: "CLICK_TEXT", value: action.target_text ?? "" });
    case "WRITE":
      if (action.target_text) {
        performCommand({ type: "CLICK_TEXT", value: action.target_text });
      }
      return performCommand({ type: "TYPE_AND_SUBMIT", value: action.text_to_write });
    case "SWIPE":
      return performCommand({ type: "SWIPE_DIRECTION", direction: action.swipe_direction });
    case "HOME":
      return performCommand({ type: "HOME" });
    case "INSTALL_APP":
      return openPlayStoreListing(action.package_name);
    case "UNINSTALL_APP":
      return requestUninstall(action.package_name);
    case "WAIT":
    case "TASK_FINISHED":
      return true;
    default:
      return false;
  }
}

/**
 * Polls the real screen until two consecutive reads look the same (content
 * settled) or the timeout elapses — a real "did the screen finish loading"
 * check instead of a fixed sleep, used before the next automation step.
 */
export async function waitForScreenStable(timeoutMs = 4000, pollMs = 300): Promise<void> {
  if (!NativeAutomation) return;
  const start = Date.now();
  let previous = "";
  while (Date.now() - start < timeoutMs) {
    const snapshot = NativeAutomation.getScreenSnapshot();
    if (snapshot === previous) return;
    previous = snapshot;
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

const emitter = NativeAutomation
  ? (new (EventEmitter as new (module: unknown) => unknown)(NativeAutomation) as {
      addListener: (
        event: "onScreenState" | "onUserTouch",
        listener: (payload: never) => void,
      ) => EventSubscription;
    })
  : null;

/** Fires every time the foreground app/screen changes, straight from the accessibility service. */
export function addScreenStateListener(listener: (event: ScreenStateEvent) => void) {
  return emitter?.addListener("onScreenState", listener as never) ?? null;
}

/** Fires the instant a real human touch is detected on screen, for emergency-stop UIs. */
export function addUserTouchListener(listener: () => void) {
  return emitter?.addListener("onUserTouch", listener as never) ?? null;
}
