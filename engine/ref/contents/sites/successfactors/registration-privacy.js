var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readSuccessFactorsRequiredRegistrationPrivacy",
    () => readSuccessFactorsRequiredRegistrationPrivacy
  ),
  parcelHelpers.export(
    exports,
    "acceptSuccessFactorsRegistrationPrivacy",
    () => acceptSuccessFactorsRegistrationPrivacy
  );
let CAREER_FORM_SELECTOR = "form#careerform",
  PRIVACY_OPENER_SELECTOR = "#dataPrivacyId",
  PRIVACY_CONSENT_INPUT_SELECTOR = "input#fbclc_dpcsId",
  DIALOG_SELECTOR = '[role="dialog"]',
  ACCEPT_BUTTON_LABELS = ["Accept", "Acknowledge", "I Acknowledge", "Confirm"],
  ACCEPT_BUTTON_SELECTOR = ACCEPT_BUTTON_LABELS.map(label => `button[name="${label}"], button[title="${label}"]`).join(", ");
function isElementVisible(element) {
  let current = element;
  for (; current;) {
    if (current.hidden || "true" === current.getAttribute("aria-hidden") || current.classList.contains("displayNone"))
      return false;
    let style = window.getComputedStyle(current);
    if ("none" === style.display || "hidden" === style.visibility) return false;
    current = current.parentElement
  }
  return true
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
function findRegistrationForm(root) {
  let careerForms = Array.from(root.querySelectorAll(CAREER_FORM_SELECTOR));
  if (1 !== careerForms.length) return null;
  let loginNsInput = careerForms[0].querySelector("input#login_ns"),
    loginNs = loginNsInput?.value;
  if (loginNsInput && !loginNs)
    try {
      let loginNsParams = new URL(careerForms[0].ownerDocument.URL).searchParams.getAll("login_ns");
      1 === loginNsParams.length && (loginNs = loginNsParams[0])
    } catch {
      return null
    }
  if ("register" !== loginNs) return null;
  let section = careerForms[0].querySelector(".content.extLoginFormContent"),
    fieldsTable = section?.querySelector("table#fieldsContainer");
  return section && fieldsTable ? careerForms[0] : null
}
function readSuccessFactorsRequiredRegistrationPrivacy({ root: root = document, isVisible: isVisible = isElementVisible } = {}) {
  if (!root.querySelectorAll) return null;
  let form = findRegistrationForm(root);
  if (!form || !isVisible(form)) return null;
  let[opener, extraOpener] = Array.from(form.querySelectorAll(PRIVACY_OPENER_SELECTOR));
  if (!opener || extraOpener || "dialog" !== opener.getAttribute("aria-haspopup") || !isVisible(opener)) return null;
  let fieldsTable = opener.closest("table#fieldsContainer"),
    row = opener.closest("tr"),
    labelCell = row?.firstElementChild,
    label = labelCell?.querySelector("label");
  if (!fieldsTable
    || fieldsTable.closest(CAREER_FORM_SELECTOR) !== form
    || !row
    || !labelCell
    || !label
    || !isVisible(label)
    || !/^Terms of Use\s*:?\s*\*$/i.test(labelCell.textContent?.replace(/\s+/g, " ").trim() || ""))
    return null;
  let[consentInput, extraConsentInput] = Array.from(form.querySelectorAll(PRIVACY_CONSENT_INPUT_SELECTOR)),
    isCommitted = !!consentInput
      && !extraConsentInput
      && "hidden" === consentInput.type
      && consentInput.form === form
      && row.contains(consentInput)
      && !!consentInput.value.trim();
  return { opener: opener, committed: isCommitted }
}
function getVisibleDialogs(root, isVisible) {
  return Array.from(root.querySelectorAll(DIALOG_SELECTOR)).filter(dialog => isVisible(dialog))
}
async function waitForNewDialog(root, isVisible, wait, existingDialogs) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let newDialogs = getVisibleDialogs(root, isVisible).filter(dialog => !existingDialogs.has(dialog));
    if (1 === newDialogs.length) return newDialogs[0];
    if (newDialogs.length > 1) break;
    await wait(100)
  }
  return null
}
async function waitForDialogClose(root, dialog, isVisible, wait) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!getVisibleDialogs(root, isVisible).includes(dialog)) return true;
    await wait(100)
  }
  return !getVisibleDialogs(root, isVisible).includes(dialog)
}
async function acceptSuccessFactorsRegistrationPrivacy({ root: root = document, isVisible: isVisible = isElementVisible, wait: wait = sleep } = {}) {
  let result = {
      foundRegistrationForm: false,
      foundOpener: false,
      openedDialog: false,
      accepted: false
    },
    form = findRegistrationForm(root);
  if (!form || !isVisible(form)) return result;
  result.foundRegistrationForm = true;
  let openers = Array.from(form.querySelectorAll(PRIVACY_OPENER_SELECTOR));
  if (1 !== openers.length || "dialog" !== openers[0].getAttribute("aria-haspopup") || !isVisible(openers[0])) return result;
  result.foundOpener = true;
  let existingDialogs = new Set(getVisibleDialogs(root, isVisible));
  openers[0].click();
  let dialog = await waitForNewDialog(root, isVisible, wait, existingDialogs);
  if (!dialog) return result;
  result.openedDialog = true;
  let acceptButtons = Array.from(dialog.querySelectorAll(ACCEPT_BUTTON_SELECTOR))
    .filter(candidate => {
      let button = candidate;
      return ACCEPT_BUTTON_LABELS.includes(button.textContent?.trim() ?? "")
        && button.getAttribute("type")?.toLowerCase() === "button"
        && !button.disabled
        && isVisible(button)
    });
  if (1 !== acceptButtons.length) return result.dialogStillOpen = true, result;
  acceptButtons[0].click(),
    result.accepted = await waitForDialogClose(root, dialog, isVisible, wait),
    result.accepted || (result.dialogStillOpen = true);
  let consentInput = form.querySelector(PRIVACY_CONSENT_INPUT_SELECTOR);
  return consentInput && (result.accepted = result.accepted && !!consentInput.value.trim()),
    result
}
