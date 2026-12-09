import { delay } from "../../utils/delay";
export function capturePaycomSubmitBaseline() {
  return countVisibleSubmitErrors();
}
export async function waitForPaycomSubmitOutcome(baselineErrorCount, submitButton, signal, options: Record<string, any> = {}) {
  const pollMs = options.pollMs ?? 250;
  const maxPolls = options.maxPolls ?? 14;
  const findSubmitButton = options.findSubmitButton;
  for (let i = 0; i < maxPolls; i++) {
    if (signal?.aborted) return "failure";
    await delay(pollMs);
    if (findSubmitButton && findSubmitButton() === null) return "success";
    const currentErrorCount = countVisibleSubmitErrors();
    if (baselineErrorCount === 0) {
      if (currentErrorCount > 0) {
        if (submitButton && !submitButton.closest(".uiLoadingButton-error")) continue;
        return "failure";
      }
    } else if (currentErrorCount === 0) return "success";
  }
  if (findSubmitButton && findSubmitButton() === null) return "success";
  const finalErrorCount = countVisibleSubmitErrors();
  return finalErrorCount === 0 ? "success" : "failure";
}
function countVisibleSubmitErrors() {
  const errorElements = document.querySelectorAll(".uiLoadingButton-error");
  let visibleCount = 0;
  for (const errorNode of Array.from(errorElements)) {
    const errorElement = errorNode as HTMLElement;
    if (errorElement.offsetParent !== null || errorElement.getClientRects().length > 0) visibleCount++;
  }
  return visibleCount;
}
