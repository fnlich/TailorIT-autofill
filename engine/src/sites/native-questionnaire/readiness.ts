import { driverIdle } from "../../driver/presence";
/**
 * 2026-12-10 (the audit's S3-02): the driver stands in for the reference's helper app. The reference restored a
 * questionnaire's continuation once its sidebar was mounted (`#tailorit-helper-plugin` > `#tailorit-helper-root`) and its
 * start hook had marked the page's listener ready; neither exists here, so every continuation waited its 120 s and was
 * dropped. Ready now: the frame's driver is there and runs no fill of its own (driver/presence.ts driverIdle), whose fill
 * the continuation's own check (`restoring`, which a fill begun meanwhile clears) then never doubles.
 */
export function isSidebarReady(_root = document) {
  return driverIdle();
}
