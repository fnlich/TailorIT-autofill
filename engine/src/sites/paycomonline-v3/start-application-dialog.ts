import { delay } from "../../utils/delay";
import { MODAL_DIALOG_SELECTOR, START_APPLICATION_TITLE, APPLY_MANUALLY_TEXT, AUTOFILL_WITH_RESUME_TEXT, RESUME_UPLOADED_TITLE, ONLY_ATTACH_RESUME_TEXT, REPLACE_ALL_ENTRIES_TEXT } from "../../constants/sites/paycomonline-v3";
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isVisible(element) {
  const rect = element.getBoundingClientRect();
  const computedStyle = element.ownerDocument?.defaultView?.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && computedStyle?.display !== "none" && computedStyle?.visibility !== "hidden";
}
function getDialogTitle(dialog) {
  const headings = Array.from(dialog.querySelectorAll("h1, h2, h3, h4, h5, h6"));
  return normalizeText(headings.find(isVisible)?.textContent);
}
function getVisibleDialogs(root) {
  return Array.from(root.querySelectorAll(MODAL_DIALOG_SELECTOR)).filter(isVisible);
}
function findButtonByText(dialog, buttonText) {
  return Array.from(dialog.querySelectorAll("button")).find(button => isVisible(button) && normalizeText(button.textContent) === buttonText) ?? null;
}
function findDialog(root, dialogConfig) {
  const dialogs = getVisibleDialogs(root);
  const matchedDialog = dialogs.find(dialog => getDialogTitle(dialog) === dialogConfig.title);
  return matchedDialog ? {
    dialog: matchedDialog,
    topmost: dialogs[dialogs.length - 1] === matchedDialog
  } : null;
}
async function dismissDialog(dialogConfig, root, options) {
  const timeoutMs = options.timeoutMs ?? dialogConfig.defaultTimeoutMs;
  const intervalMs = options.intervalMs ?? 50;
  const searchStartedAt = Date.now();
  let dialogMatch = findDialog(root, dialogConfig);
  while (!dialogMatch && Date.now() - searchStartedAt < timeoutMs) {
    await delay(intervalMs);
    dialogMatch = findDialog(root, dialogConfig);
  }
  if (!dialogMatch) return "not-found";
  if (!dialogMatch.topmost) return "blocked";
  const actionButton = findButtonByText(dialogMatch.dialog, dialogConfig.actionText);
  const companionButton = findButtonByText(dialogMatch.dialog, dialogConfig.companionButtonText);
  if (!actionButton || !companionButton) return "button-missing";
  const activateButton = options.activateButton ?? (button => button.click());
  activateButton(actionButton);
  const closeStartedAt = Date.now();
  while (dialogMatch.dialog.isConnected && isVisible(dialogMatch.dialog) && Date.now() - closeStartedAt < timeoutMs) await delay(intervalMs);
  return dialogMatch.dialog.isConnected && isVisible(dialogMatch.dialog) ? "still-open" : "closed";
}
export function dismissPaycomStartApplicationDialog(root = document, options = {}) {
  return dismissDialog({
    title: START_APPLICATION_TITLE,
    actionText: APPLY_MANUALLY_TEXT,
    companionButtonText: AUTOFILL_WITH_RESUME_TEXT,
    defaultTimeoutMs: 750
  }, root, options);
}
export function dismissPaycomResumeParserDialog(root = document, options = {}) {
  return dismissDialog({
    title: RESUME_UPLOADED_TITLE,
    actionText: ONLY_ATTACH_RESUME_TEXT,
    companionButtonText: REPLACE_ALL_ENTRIES_TEXT,
    defaultTimeoutMs: 3000
  }, root, options);
}
