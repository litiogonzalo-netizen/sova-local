/**
 * Bridges plain (non-hook) modules like lib/actions.ts to a real blocking
 * confirmation modal for sensitive actions (payments, transfers, purchases)
 * before the automation layer taps "Pagar"/"Confirmar compra"/"Transferir".
 * ConfirmProvider registers the real implementation on mount; until then
 * this safely defaults to "not confirmed" so nothing sensitive ever
 * executes silently.
 */

export type ConfirmRequest = {
  title: string;
  message: string;
};

let handler: (request: ConfirmRequest) => Promise<boolean> = async () => false;

export function registerConfirmHandler(fn: (request: ConfirmRequest) => Promise<boolean>) {
  handler = fn;
}

/** Shows a real blocking modal and resolves true only if the user explicitly taps "Confirmar". */
export function requestUserConfirmation(request: ConfirmRequest): Promise<boolean> {
  return handler(request);
}
