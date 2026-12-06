var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "prepareRipplehireApplication",
    () => prepareRipplehireApplication
  );
var _cancellation = require("~contents/methods/cancellation");
let ENTRY_TIMEOUT_MS = 15e3,
  POLL_INTERVAL_MS = 100,
  OPEN_FORM_FAILED_MESSAGE = "Autofill could not open the application form. Please open it manually and try again.",
  JOB_CHANGED_MESSAGE = "The job page changed while opening the application. Please click Autofill again on the intended job.";
function parseRipplehireJobUrl(href) {
  try {
    let url = new URL(href),
      hashMatch = /^#(detail|apply)\/job\/(\d+)\/?$/.exec(url.hash);
    if ("https:" !== url.protocol
      || !url.hostname.endsWith(".ripplehire.com")
      || !/^\/candidate\/?$/.test(url.pathname)
      || !hashMatch)
      return null;
    return { origin: url.origin, jobId: hashMatch[2], stage: hashMatch[1] }
  } catch {
    return null
  }
}
function isElementVisible(element) {
  if (!element.isConnected || !element.getClientRects().length) return false;
  for (let node = element; node; node = node.parentElement) {
    if (node.hidden || "true" === node.getAttribute("aria-hidden")) return false;
    let computedStyle = node.ownerDocument?.defaultView?.getComputedStyle(node);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden" || computedStyle?.visibility === "collapse") return false
  }
  return true
}
function findUniqueButton(root, selector, expectedText) {
  let visibleButtons = Array.from(root.querySelectorAll(selector)).filter(isElementVisible);
  if (1 !== visibleButtons.length) return null;
  let button = visibleButtons[0];
  return button.disabled
    || "true" === button.getAttribute("aria-disabled")
    || button.getAttribute("type")?.toLowerCase() !== "button"
    || button.textContent?.replace(/\s+/g, " ").trim().toLowerCase() !== expectedText
    ? null
    : button
}
function isApplicationFormReady(root) {
  return Array.from(root.querySelectorAll("form#savecandidate"))
    .some(form => {
      if (!isElementVisible(form)) return false;
      let hasVisibleInputs = Array.from(form.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea'))
          .some(isElementVisible),
        phoneInputs = Array.from(form.querySelectorAll("input.phone")).filter(isElementVisible),
        pendingPhoneInputs = phoneInputs.filter(phoneInput => {
          let telInputContainer = phoneInput.closest(".intl-tel-input");
          return !telInputContainer?.querySelector(".selected-flag")
            || !telInputContainer.querySelector("li.country[data-dial-code][data-country-code]")
        });
      return pendingPhoneInputs.length
        && console.debug("[RippleHire][phone-ready]", {
          stage: "waiting-for-country-options",
          phoneCount: phoneInputs.length,
          pendingCount: pendingPhoneInputs.length
        }),
        hasVisibleInputs && 0 === pendingPhoneInputs.length
    })
}
async function prepareRipplehireApplication({
  root: root = document,
  getHref: getHref = () => window.location.href,
  now: now = Date.now,
  wait: wait = _cancellation.cancellableDelay
} = {}) {
  let initialJob = parseRipplehireJobUrl(getHref());
  if (!initialJob) return null;
  let startTime = now(),
    hasClickedApply = false,
    hasAcceptedTerms = false;
  for (;;) {
    (0, _cancellation.checkpoint)();
    let currentJob = parseRipplehireJobUrl(getHref());
    if (!currentJob || currentJob.origin !== initialJob.origin || currentJob.jobId !== initialJob.jobId) return JOB_CHANGED_MESSAGE;
    if (isApplicationFormReady(root)) return null;
    if (now() - startTime >= ENTRY_TIMEOUT_MS) return OPEN_FORM_FAILED_MESSAGE;
    if ("detail" === currentJob.stage && !hasClickedApply && !hasAcceptedTerms) {
      let applyButton = findUniqueButton(root, "button#btn-apply", "apply now");
      if (applyButton) {
        (0, _cancellation.checkpoint)(),
          hasClickedApply = true,
          applyButton.click();
        continue
      }
    }
    if ("apply" === currentJob.stage && !hasAcceptedTerms) {
      let acceptButton = findUniqueButton(root, "button#accept", "i agree"),
        termsContainer = acceptButton?.parentElement?.parentElement;
      if (acceptButton
        && termsContainer
        && findUniqueButton(termsContainer, "button#reject", "i don't agree")
        && Array.from(termsContainer.querySelectorAll(".terms-content")).some(isElementVisible)) {
        (0, _cancellation.checkpoint)(),
          hasAcceptedTerms = true,
          acceptButton.click();
        continue
      }
    }
    await wait(Math.min(POLL_INTERVAL_MS, ENTRY_TIMEOUT_MS - (now() - startTime)))
  }
}
