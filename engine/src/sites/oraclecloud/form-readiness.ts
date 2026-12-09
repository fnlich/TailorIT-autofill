import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { isOracleAlreadyAppliedPage } from "./application-state";
import { BLOCK_HEADING_SELECTOR, FORM_CONTROL_SELECTOR } from "../../constants/sites/oraclecloud";
function isElementVisible(element) {
  const rect = element.getBoundingClientRect();
  const computedStyle = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.opacity !== "0";
}
function isUsableControl(control) {
  if (control.matches(':disabled, [aria-disabled="true"]') || control.closest(".input-row--invisible")) return false;
  if (isElementVisible(control)) return true;
  if (!control.matches('input.input-row__hidden-control[type="radio"], input.input-row__hidden-control[type="checkbox"]')) return false;
  const inputRow = control.closest(".input-row");
  return !!inputRow && isElementVisible(inputRow) && Array.from(control.labels || []).some(label => inputRow.contains(label) && label.control === control && !!label.textContent?.trim() && isElementVisible(label));
}
export function getOracleApplyFormReadiness(root = document) {
  const urlSectionNumber = Number(window.location.pathname.match(/\/apply\/section\/(\d+)/)?.[1]);
  const stepMatch = Array.from(root.querySelectorAll("h1")).map(heading => heading.textContent?.match(/\bstep\s+(\d+)\s+of\s+\d+/i)).find(Boolean);
  const isStepMismatch = !!(urlSectionNumber && stepMatch && Number(stepMatch[1]) !== urlSectionNumber);
  const visibleBlocks = Array.from(root.querySelectorAll("apply-flow-block")).filter(isElementVisible);
  let headerCount = 0;
  let controlCount = 0;
  let hasEmptyHeader = false;
  let hasAgreementsRow = false;
  for (const block of visibleBlocks) {
    const agreementsRow = block.querySelector(".apply-flow-agreements__row");
    if (agreementsRow && isElementVisible(agreementsRow)) hasAgreementsRow = true;
    const blockHeading = block.querySelector(BLOCK_HEADING_SELECTOR);
    if (blockHeading?.textContent?.trim()) headerCount++;else if (block.querySelector(".apply-flow-block__header") && !agreementsRow) hasEmptyHeader = true;
    controlCount += Array.from(block.querySelectorAll(FORM_CONTROL_SELECTOR)).filter(isUsableControl).length;
  }
  const isBusy = Array.from(root.querySelectorAll('apply-flow-block [aria-busy="true"], apply-flow-block[aria-busy="true"]')).some(isElementVisible);
  return {
    ready: visibleBlocks.length > 0 && (headerCount > 0 || hasAgreementsRow) && controlCount > 0 && !hasEmptyHeader && !isBusy && !isStepMismatch,
    sectionCount: visibleBlocks.length,
    headerCount,
    controlCount
  };
}
export function getOracleEmailFormReadiness(root = document) {
  const verificationSections = Array.from(root.querySelectorAll("section.email-verification, section.quick-apply-flow__content:has(quick-email-verification-form)")).filter(isElementVisible);
  let controlCount = 0;
  let contactInputCount = 0;
  let hasIncompleteDisclaimer = false;
  let hasIncompleteCountryCode = false;
  const isBusy = verificationSections.some(section => section.getAttribute("aria-busy") === "true" || Array.from(section.querySelectorAll('[aria-busy="true"]')).some(isElementVisible));
  for (const section of verificationSections) {
    const contactInputs = section.querySelectorAll<HTMLInputElement>('input[type="email"], .phone-row input[type="tel"].phone-row__input');
    for (const contactInput of contactInputs) {
      const inputRow = contactInput.closest(".input-row");
      const labelText = inputRow?.querySelector(".input-row__linebreak, .input-row__label-text");
      if (!contactInput.closest(".input-row--invisible") && isElementVisible(contactInput) && !contactInput.disabled && !contactInput.readOnly && labelText?.textContent?.trim() && (controlCount++, contactInputCount++, contactInput.type === "tel")) {
        const countryCodeInput = inputRow?.querySelector<HTMLInputElement>("#country-codes-dropdownphone-number");
        const countryCodeLabel = countryCodeInput?.closest(".cx-select-container")?.querySelector(".input-field__label");
        if (countryCodeInput && isElementVisible(countryCodeInput) && !countryCodeInput.disabled && !countryCodeInput.readOnly && countryCodeLabel?.textContent?.trim()) controlCount++;else hasIncompleteCountryCode = true;
      }
    }
    for (const disclaimer of section.querySelectorAll("legal-disclaimer")) {
      const disclaimerCheckbox = disclaimer.querySelector<HTMLInputElement>('input[type="checkbox"]');
      const checkboxLabel = disclaimer.querySelector(".apply-flow-input-checkbox__label");
      if (disclaimerCheckbox && !disclaimerCheckbox.disabled && checkboxLabel?.textContent?.trim() && isElementVisible(checkboxLabel)) controlCount++;else hasIncompleteDisclaimer = true;
    }
  }
  return {
    ready: contactInputCount === 1 && !hasIncompleteCountryCode && !hasIncompleteDisclaimer && !isBusy,
    sectionCount: verificationSections.length,
    headerCount: contactInputCount,
    controlCount
  };
}
export function waitForOracleApplyFormReady(options = {}) {
  return waitForFormReadiness(getOracleApplyFormReadiness, options);
}
export function waitForOracleEmailFormReady(options = {}) {
  return waitForFormReadiness(getOracleEmailFormReadiness, options);
}
async function waitForFormReadiness(getReadiness, options) {
  const {
    timeout = 20000,
    settleMs = 400,
    interval = 200
  } = options;
  const startPathname = window.location.pathname;
  const startTime = Date.now();
  let lastSignature = "";
  let stableSince = startTime;
  while (Date.now() - startTime <= timeout && (checkpoint(), !isOracleAlreadyAppliedPage() && window.location.pathname === startPathname)) {
    const readiness = getReadiness();
    const signature = readiness.ready ? `${readiness.sectionCount}:${readiness.headerCount}:${readiness.controlCount}` : "";
    if (!(signature && signature === lastSignature)) stableSince = Date.now();
    if ((lastSignature = signature) && Date.now() - stableSince >= settleMs) return true;
    const remainingMs = timeout - (Date.now() - startTime);
    if (remainingMs <= 0) break;
    await cancellableDelay(Math.min(interval, remainingMs));
  }
  return false;
}
