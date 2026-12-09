import { CAREER_FORM_SELECTOR, PRIVACY_OPENER_SELECTOR, PRIVACY_CONSENT_INPUT_SELECTOR, DIALOG_SELECTOR, ACCEPT_BUTTON_LABELS } from "../../constants/sites/successfactors";
const ACCEPT_BUTTON_SELECTOR = ACCEPT_BUTTON_LABELS.map(label => `button[name="${label}"], button[title="${label}"]`).join(", ");
function isElementVisible(element) {
  let current = element;
  while (current) {
    if (current.hidden || current.getAttribute("aria-hidden") === "true" || current.classList.contains("displayNone")) return false;
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden") return false;
    current = current.parentElement;
  }
  return true;
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
function findRegistrationForm(root) {
  const careerForms = Array.from(root.querySelectorAll(CAREER_FORM_SELECTOR));
  if (careerForms.length !== 1) return null;
  const loginNsInput = careerForms[0].querySelector("input#login_ns");
  let loginNs = loginNsInput?.value;
  if (loginNsInput && !loginNs) try {
    const loginNsParams = new URL(careerForms[0].ownerDocument.URL).searchParams.getAll("login_ns");
    if (loginNsParams.length === 1) loginNs = loginNsParams[0];
  } catch {
    return null;
  }
  if (loginNs !== "register") return null;
  const section = careerForms[0].querySelector(".content.extLoginFormContent");
  const fieldsTable = section?.querySelector("table#fieldsContainer");
  return section && fieldsTable ? careerForms[0] : null;
}
export function readSuccessFactorsRequiredRegistrationPrivacy({
  root = document,
  isVisible = isElementVisible
} = {}) {
  if (!root.querySelectorAll) return null;
  const form = findRegistrationForm(root);
  if (!form || !isVisible(form)) return null;
  const [opener, extraOpener] = Array.from(form.querySelectorAll(PRIVACY_OPENER_SELECTOR));
  if (!opener || extraOpener || opener.getAttribute("aria-haspopup") !== "dialog" || !isVisible(opener)) return null;
  const fieldsTable = opener.closest("table#fieldsContainer");
  const row = opener.closest("tr");
  const labelCell = row?.firstElementChild;
  const label = labelCell?.querySelector("label");
  if (!fieldsTable || fieldsTable.closest(CAREER_FORM_SELECTOR) !== form || !row || !labelCell || !label || !isVisible(label) || !/^Terms of Use\s*:?\s*\*$/i.test(labelCell.textContent?.replace(/\s+/g, " ").trim() || "")) return null;
  const [consentInput, extraConsentInput] = Array.from(form.querySelectorAll(PRIVACY_CONSENT_INPUT_SELECTOR));
  const isCommitted = !!consentInput && !extraConsentInput && consentInput.type === "hidden" && consentInput.form === form && row.contains(consentInput) && !!consentInput.value.trim();
  return {
    opener,
    committed: isCommitted
  };
}
function getVisibleDialogs(root, isVisible) {
  return Array.from(root.querySelectorAll(DIALOG_SELECTOR)).filter(dialog => isVisible(dialog));
}
async function waitForNewDialog(root, isVisible, wait, existingDialogs) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const newDialogs = getVisibleDialogs(root, isVisible).filter(dialog => !existingDialogs.has(dialog));
    if (newDialogs.length === 1) return newDialogs[0];
    if (newDialogs.length > 1) break;
    await wait(100);
  }
  return null;
}
async function waitForDialogClose(root, dialog, isVisible, wait) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!getVisibleDialogs(root, isVisible).includes(dialog)) return true;
    await wait(100);
  }
  return !getVisibleDialogs(root, isVisible).includes(dialog);
}
export async function acceptSuccessFactorsRegistrationPrivacy({
  root = document,
  isVisible = isElementVisible,
  wait = sleep
} = {}) {
  const result: Record<string, any> = {
    foundRegistrationForm: false,
    foundOpener: false,
    openedDialog: false,
    accepted: false
  };
  const form = findRegistrationForm(root);
  if (!form || !isVisible(form)) return result;
  result.foundRegistrationForm = true;
  const openers = Array.from(form.querySelectorAll(PRIVACY_OPENER_SELECTOR));
  if (openers.length !== 1 || openers[0].getAttribute("aria-haspopup") !== "dialog" || !isVisible(openers[0])) return result;
  result.foundOpener = true;
  const existingDialogs = new Set(getVisibleDialogs(root, isVisible));
  openers[0].click();
  const dialog = await waitForNewDialog(root, isVisible, wait, existingDialogs);
  if (!dialog) return result;
  result.openedDialog = true;
  const acceptButtons = Array.from(dialog.querySelectorAll(ACCEPT_BUTTON_SELECTOR)).filter(candidate => {
    const button = candidate;
    return ACCEPT_BUTTON_LABELS.includes(button.textContent?.trim() ?? "") && button.getAttribute("type")?.toLowerCase() === "button" && !button.disabled && isVisible(button);
  });
  if (acceptButtons.length !== 1) {
    result.dialogStillOpen = true;
    return result;
  }
  acceptButtons[0].click();
  result.accepted = await waitForDialogClose(root, dialog, isVisible, wait);
  if (!result.accepted) result.dialogStillOpen = true;
  const consentInput = form.querySelector(PRIVACY_CONSENT_INPUT_SELECTOR);
  if (consentInput) result.accepted = result.accepted && !!consentInput.value.trim();
  return result;
}
