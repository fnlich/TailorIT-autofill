var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isTikTokUsdsPrivacyPolicy(label, url) {
  return url?.hostname === "careers.tiktokusds.com"
    && /^\/usds\/resume\/[^/]+\/apply\/?$/.test(url.pathname)
    && /^I have read and agreed to the Privacy Policy\.?$/i.test(label)
}
function getTikTokSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[data-test="applyResumeBtn"]'))
      .find(button => !(!button.isConnected || button.disabled || button.matches(":disabled"))
        && "true" !== button.getAttribute("aria-disabled")
        && ("function" == typeof button.checkVisibility ? button.checkVisibility() : !!button.offsetParent))
    ?? null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTikTokUsdsPrivacyPolicy", () => isTikTokUsdsPrivacyPolicy),
  parcelHelpers.export(exports, "getTikTokSubmitButton", () => getTikTokSubmitButton)
