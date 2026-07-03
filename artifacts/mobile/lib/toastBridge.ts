/**
 * Lets plain (non-hook) modules like lib/actions.ts trigger a flash toast —
 * e.g. "se requiere permiso de calendario" with an "Abrir ajustes" button —
 * without needing to be React components themselves. ToastProvider
 * registers the real implementation on mount; until then this is a no-op.
 */

export type FlashAction = { label: string; onPress: () => void };

let handler: (message: string, action?: FlashAction) => void = () => {};
let settingsHandler: (message: string) => void = () => {};

export function registerToastHandlers(
  flash: (message: string, action?: FlashAction) => void,
  flashSettings: (message: string) => void,
) {
  handler = flash;
  settingsHandler = flashSettings;
}

export function flashToast(message: string, action?: FlashAction) {
  handler(message, action);
}

export function flashSettingsToast(message: string) {
  settingsHandler(message);
}
