export function isIcimsAssessmentPage(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && parsedUrl.hostname.endsWith(".icims.com") && /^\/jobs\/\d+\/[^/]+\/assessment\/?$/.test(parsedUrl.pathname);
  } catch {
    return false;
  }
}
export function getIcimsAssessmentContinueButton(doc, isVisible = element => element.getClientRects().length > 0) {
  if (!isIcimsAssessmentPage(doc.URL)) return null;
  const continueButtons = Array.from(doc.querySelectorAll('a.iCIMS_Anchor[id^="assessmentLink"] button#submit')).filter(button => {
    const anchor = button.closest("a");
    const buttonText = (button.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
    const isContinueApplication = buttonText === "click here to continue your application";
    const isTaxCreditFinalStep = buttonText === "final step" && /\bemployment\s+tax\s+credit\s+eligibility\b/i.test(anchor?.textContent ?? "");
    return /^assessmentLink\d+$/.test(anchor?.id ?? "") && anchor?.hasAttribute("href") && anchor.getAttribute("aria-disabled") !== "true" && !button.disabled && button.getAttribute("aria-disabled") !== "true" && isVisible(button) && (isContinueApplication || isTaxCreditFinalStep);
  });
  return continueButtons.length === 1 ? continueButtons[0] : null;
}
