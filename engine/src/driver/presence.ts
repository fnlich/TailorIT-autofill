// The driver's mark on its frame's world (entries/content.ts): the object it answers with, under one symbol, which the
// engine's modules in the same world can read.
export const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');

/**
 * 2026-12-10 (the audit's S3-02): whether the frame's driver is there and runs no fill now. The reference's fillers
 * waited for its helper app's listener (its sidebar, `#tailorit-helper-plugin`, and the listener-ready mark its start
 * hook set) before they filled a page by themselves; the driver stands in for that app, and a fill it is running now
 * holds such a fill back, as the helper app's own fill did.
 */
export function driverIdle() {
  const driver = globalThis[DRIVER_KEY];
  return !!driver && typeof driver.idle === 'function' && driver.idle() === true;
}
