import { cancellableDelay, checkpoint } from "../../fill/methods/cancellation";
import { ENTRY_TIMEOUT_MS, OPEN_FORM_FAILED_MESSAGE, JOB_CHANGED_MESSAGE } from "../../constants/sites/ripplehire";
import { POLL_INTERVAL_MS } from "../../constants/sites/shared";
function parseRipplehireJobUrl(href) {
  try {
    const url = new URL(href);
    const hashMatch = /^#(detail|apply)\/job\/(\d+)\/?$/.exec(url.hash);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".ripplehire.com") || !/^\/candidate\/?$/.test(url.pathname) || !hashMatch) return null;
    return {
      origin: url.origin,
      jobId: hashMatch[2],
      stage: hashMatch[1]
    };
  } catch {
    return null;
  }
}
function isElementVisible(element) {
  if (!element.isConnected || !element.getClientRects().length) return false;
  for (let node = element; node; node = node.parentElement) {
    if (node.hidden || node.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = node.ownerDocument?.defaultView?.getComputedStyle(node);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden" || computedStyle?.visibility === "collapse") return false;
  }
  return true;
}
function findUniqueButton(root, selector, expectedText) {
  const visibleButtons = Array.from(root.querySelectorAll(selector)).filter(isElementVisible);
  if (visibleButtons.length !== 1) return null;
  const button = visibleButtons[0];
  return button.disabled || button.getAttribute("aria-disabled") === "true" || button.getAttribute("type")?.toLowerCase() !== "button" || button.textContent?.replace(/\s+/g, " ").trim().toLowerCase() !== expectedText ? null : button;
}
function isApplicationFormReady(root) {
  return Array.from(root.querySelectorAll("form#savecandidate")).some(form => {
    if (!isElementVisible(form)) return false;
    const hasVisibleInputs = Array.from(form.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea')).some(isElementVisible);
    const phoneInputs = Array.from(form.querySelectorAll("input.phone")).filter(isElementVisible);
    const pendingPhoneInputs = phoneInputs.filter(phoneInput => {
      const telInputContainer = phoneInput.closest(".intl-tel-input");
      return !telInputContainer?.querySelector(".selected-flag") || !telInputContainer.querySelector("li.country[data-dial-code][data-country-code]");
    });
    if (pendingPhoneInputs.length) console.debug("[RippleHire][phone-ready]", {
      stage: "waiting-for-country-options",
      phoneCount: phoneInputs.length,
      pendingCount: pendingPhoneInputs.length
    });
    return hasVisibleInputs && pendingPhoneInputs.length === 0;
  });
}
export async function prepareRipplehireApplication({
  root = document,
  getHref = () => window.location.href,
  now = Date.now,
  wait = cancellableDelay
} = {}) {
  const initialJob = parseRipplehireJobUrl(getHref());
  if (!initialJob) return null;
  const startTime = now();
  let hasClickedApply = false;
  let hasAcceptedTerms = false;
  for (;;) {
    checkpoint();
    const currentJob = parseRipplehireJobUrl(getHref());
    if (!currentJob || currentJob.origin !== initialJob.origin || currentJob.jobId !== initialJob.jobId) return JOB_CHANGED_MESSAGE;
    if (isApplicationFormReady(root)) return null;
    if (now() - startTime >= ENTRY_TIMEOUT_MS) return OPEN_FORM_FAILED_MESSAGE;
    if (currentJob.stage === "detail" && !hasClickedApply && !hasAcceptedTerms) {
      const applyButton = findUniqueButton(root, "button#btn-apply", "apply now");
      if (applyButton) {
        checkpoint();
        hasClickedApply = true;
        applyButton.click();
        continue;
      }
    }
    if (currentJob.stage === "apply" && !hasAcceptedTerms) {
      const acceptButton = findUniqueButton(root, "button#accept", "i agree");
      const termsContainer = acceptButton?.parentElement?.parentElement;
      if (acceptButton && termsContainer && findUniqueButton(termsContainer, "button#reject", "i don't agree") && Array.from(termsContainer.querySelectorAll(".terms-content")).some(isElementVisible)) {
        checkpoint();
        hasAcceptedTerms = true;
        acceptButton.click();
        continue;
      }
    }
    await wait(Math.min(POLL_INTERVAL_MS, ENTRY_TIMEOUT_MS - (now() - startTime)));
  }
}
