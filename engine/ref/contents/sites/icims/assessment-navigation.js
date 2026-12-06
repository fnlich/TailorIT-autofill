var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isIcimsAssessmentPage(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && parsedUrl.hostname.endsWith(".icims.com")
      && /^\/jobs\/\d+\/[^/]+\/assessment\/?$/.test(parsedUrl.pathname)
  } catch {
    return false
  }
}
function getIcimsAssessmentContinueButton(doc, isVisible = element => element.getClientRects().length > 0) {
  if (!isIcimsAssessmentPage(doc.URL)) return null;
  let continueButtons = Array.from(doc.querySelectorAll('a.iCIMS_Anchor[id^="assessmentLink"] button#submit'))
    .filter(button => {
      let anchor = button.closest("a"),
        buttonText = (button.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase(),
        isContinueApplication = "click here to continue your application" === buttonText,
        isTaxCreditFinalStep = "final step" === buttonText && /\bemployment\s+tax\s+credit\s+eligibility\b/i.test(anchor?.textContent ?? "");
      return /^assessmentLink\d+$/.test(anchor?.id ?? "")
        && anchor?.hasAttribute("href")
        && "true" !== anchor.getAttribute("aria-disabled")
        && !button.disabled
        && "true" !== button.getAttribute("aria-disabled")
        && isVisible(button)
        && (isContinueApplication || isTaxCreditFinalStep)
    });
  return 1 === continueButtons.length ? continueButtons[0] : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isIcimsAssessmentPage", () => isIcimsAssessmentPage),
  parcelHelpers.export(
    exports,
    "getIcimsAssessmentContinueButton",
    () => getIcimsAssessmentContinueButton
  )
