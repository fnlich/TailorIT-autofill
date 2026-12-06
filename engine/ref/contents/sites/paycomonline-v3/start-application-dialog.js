var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "dismissPaycomStartApplicationDialog",
    () => dismissPaycomStartApplicationDialog
  ),
  parcelHelpers.export(
    exports,
    "dismissPaycomResumeParserDialog",
    () => dismissPaycomResumeParserDialog
  );
var _delay = require("~utils/delay");
let MODAL_DIALOG_SELECTOR = '[role="dialog"][aria-modal="true"]',
  START_APPLICATION_TITLE = "start application",
  APPLY_MANUALLY_TEXT = "apply manually",
  AUTOFILL_WITH_RESUME_TEXT = "autofill with resume/cv",
  RESUME_UPLOADED_TITLE = "new resume/cv uploaded",
  ONLY_ATTACH_RESUME_TEXT = "no, only attach the new resume/cv.",
  REPLACE_ALL_ENTRIES_TEXT = "yes, replace all existing entries with the new resume/cv information.";
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isVisible(element) {
  let rect = element.getBoundingClientRect(),
    computedStyle = element.ownerDocument?.defaultView?.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && computedStyle?.display !== "none" && computedStyle?.visibility !== "hidden"
}
function getDialogTitle(dialog) {
  let headings = Array.from(dialog.querySelectorAll("h1, h2, h3, h4, h5, h6"));
  return normalizeText(headings.find(isVisible)?.textContent)
}
function getVisibleDialogs(root) {
  return Array.from(root.querySelectorAll(MODAL_DIALOG_SELECTOR)).filter(isVisible)
}
function findButtonByText(dialog, buttonText) {
  return Array.from(dialog.querySelectorAll("button"))
      .find(button => isVisible(button) && normalizeText(button.textContent) === buttonText)
    ?? null
}
function findDialog(root, dialogConfig) {
  let dialogs = getVisibleDialogs(root),
    matchedDialog = dialogs.find(dialog => getDialogTitle(dialog) === dialogConfig.title);
  return matchedDialog ? { dialog: matchedDialog, topmost: dialogs[dialogs.length - 1] === matchedDialog } : null
}
async function dismissDialog(dialogConfig, root, options) {
  let timeoutMs = options.timeoutMs ?? dialogConfig.defaultTimeoutMs,
    intervalMs = options.intervalMs ?? 50,
    searchStartedAt = Date.now(),
    dialogMatch = findDialog(root, dialogConfig);
  for (; !dialogMatch && Date.now() - searchStartedAt < timeoutMs;)
    await (0, _delay.delay)(intervalMs),
      dialogMatch = findDialog(root, dialogConfig);
  if (!dialogMatch) return "not-found";
  if (!dialogMatch.topmost) return "blocked";
  let actionButton = findButtonByText(dialogMatch.dialog, dialogConfig.actionText),
    companionButton = findButtonByText(dialogMatch.dialog, dialogConfig.companionButtonText);
  if (!actionButton || !companionButton) return "button-missing";
  let activateButton = options.activateButton ?? (button => button.click());
  activateButton(actionButton);
  let closeStartedAt = Date.now();
  for (; dialogMatch.dialog.isConnected && isVisible(dialogMatch.dialog) && Date.now() - closeStartedAt < timeoutMs;)
    await (0, _delay.delay)(intervalMs);
  return dialogMatch.dialog.isConnected && isVisible(dialogMatch.dialog) ? "still-open" : "closed"
}
function dismissPaycomStartApplicationDialog(root = document, options = {}) {
  return dismissDialog(
    {
      title: START_APPLICATION_TITLE,
      actionText: APPLY_MANUALLY_TEXT,
      companionButtonText: AUTOFILL_WITH_RESUME_TEXT,
      defaultTimeoutMs: 750
    },
    root,
    options
  )
}
function dismissPaycomResumeParserDialog(root = document, options = {}) {
  return dismissDialog(
    {
      title: RESUME_UPLOADED_TITLE,
      actionText: ONLY_ATTACH_RESUME_TEXT,
      companionButtonText: REPLACE_ALL_ENTRIES_TEXT,
      defaultTimeoutMs: 3e3
    },
    root,
    options
  )
}
