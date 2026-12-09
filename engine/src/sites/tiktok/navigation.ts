export function isTikTokUsdsPrivacyPolicy(label, url) {
  return url?.hostname === "careers.tiktokusds.com" && /^\/usds\/resume\/[^/]+\/apply\/?$/.test(url.pathname) && /^I have read and agreed to the Privacy Policy\.?$/i.test(label);
}
export function getTikTokSubmitButton(root = document) {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-test="applyResumeBtn"]')).find(button => !(!button.isConnected || button.disabled || button.matches(":disabled")) && button.getAttribute("aria-disabled") !== "true" && (typeof button.checkVisibility === "function" ? button.checkVisibility() : !!button.offsetParent)) ?? null;
}
