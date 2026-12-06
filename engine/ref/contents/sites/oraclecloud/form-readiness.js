var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleApplyFormReadiness",
    () => getOracleApplyFormReadiness
  ),
  parcelHelpers.export(
    exports,
    "getOracleEmailFormReadiness",
    () => getOracleEmailFormReadiness
  ),
  parcelHelpers.export(
    exports,
    "waitForOracleApplyFormReady",
    () => waitForOracleApplyFormReady
  ),
  parcelHelpers.export(
    exports,
    "waitForOracleEmailFormReady",
    () => waitForOracleEmailFormReady
  );
var _cancellation = require("~contents/methods/cancellation"),
  _applicationState = require("./application-state");
let BLOCK_HEADING_SELECTOR = ".apply-flow-block__header h2, .apply-flow-block__header h3",
  FORM_CONTROL_SELECTOR = 'input:not([type="hidden"]), textarea, select, button, [role="radio"]';
function isElementVisible(element) {
  let rect = element.getBoundingClientRect(),
    computedStyle = window.getComputedStyle(element);
  return rect.width > 0
    && rect.height > 0
    && "none" !== computedStyle.display
    && "hidden" !== computedStyle.visibility
    && "0" !== computedStyle.opacity
}
function isUsableControl(control) {
  if (control.matches(':disabled, [aria-disabled="true"]') || control.closest(".input-row--invisible"))
    return false;
  if (isElementVisible(control)) return true;
  if (!control.matches('input.input-row__hidden-control[type="radio"], input.input-row__hidden-control[type="checkbox"]'))
    return false;
  let inputRow = control.closest(".input-row");
  return !!inputRow
    && isElementVisible(inputRow)
    && Array.from(control.labels || [])
      .some(label => inputRow.contains(label) && label.control === control && !!label.textContent?.trim() && isElementVisible(label))
}
function getOracleApplyFormReadiness(root = document) {
  let urlSectionNumber = Number(window.location.pathname.match(/\/apply\/section\/(\d+)/)?.[1]),
    stepMatch = Array
      .from(root.querySelectorAll("h1"))
      .map(heading => heading.textContent?.match(/\bstep\s+(\d+)\s+of\s+\d+/i))
      .find(Boolean),
    isStepMismatch = !!(urlSectionNumber && stepMatch && Number(stepMatch[1]) !== urlSectionNumber),
    visibleBlocks = Array.from(root.querySelectorAll("apply-flow-block")).filter(isElementVisible),
    headerCount = 0,
    controlCount = 0,
    hasEmptyHeader = false,
    hasAgreementsRow = false;
  for (let block of visibleBlocks) {
    let agreementsRow = block.querySelector(".apply-flow-agreements__row");
    agreementsRow && isElementVisible(agreementsRow) && (hasAgreementsRow = true);
    let blockHeading = block.querySelector(BLOCK_HEADING_SELECTOR);
    blockHeading?.textContent?.trim()
      ? headerCount++
      : block.querySelector(".apply-flow-block__header") && !agreementsRow && (hasEmptyHeader = true),
      controlCount += Array.from(block.querySelectorAll(FORM_CONTROL_SELECTOR)).filter(isUsableControl).length
  }
  let isBusy = Array.from(root.querySelectorAll('apply-flow-block [aria-busy="true"], apply-flow-block[aria-busy="true"]'))
    .some(isElementVisible);
  return {
    ready: visibleBlocks.length > 0
      && (headerCount > 0 || hasAgreementsRow)
      && controlCount > 0
      && !hasEmptyHeader
      && !isBusy
      && !isStepMismatch,
    sectionCount: visibleBlocks.length,
    headerCount: headerCount,
    controlCount: controlCount
  }
}
function getOracleEmailFormReadiness(root = document) {
  let verificationSections = Array.from(root.querySelectorAll("section.email-verification, section.quick-apply-flow__content:has(quick-email-verification-form)"))
      .filter(isElementVisible),
    controlCount = 0,
    contactInputCount = 0,
    hasIncompleteDisclaimer = false,
    hasIncompleteCountryCode = false,
    isBusy = verificationSections.some(section => "true" === section.getAttribute("aria-busy")
      || Array.from(section.querySelectorAll('[aria-busy="true"]')).some(isElementVisible));
  for (let section of verificationSections) {
    let contactInputs = section.querySelectorAll('input[type="email"], .phone-row input[type="tel"].phone-row__input');
    for (let contactInput of contactInputs) {
      let inputRow = contactInput.closest(".input-row"),
        labelText = inputRow?.querySelector(".input-row__linebreak, .input-row__label-text");
      if (!contactInput.closest(".input-row--invisible")
        && isElementVisible(contactInput)
        && !contactInput.disabled
        && !contactInput.readOnly
        && labelText?.textContent?.trim()
        && (controlCount++, contactInputCount++, "tel" === contactInput.type)) {
        let countryCodeInput = inputRow?.querySelector("#country-codes-dropdownphone-number"),
          countryCodeLabel = countryCodeInput?.closest(".cx-select-container")?.querySelector(".input-field__label");
        countryCodeInput
          && isElementVisible(countryCodeInput)
          && !countryCodeInput.disabled
          && !countryCodeInput.readOnly
          && countryCodeLabel?.textContent?.trim()
          ? controlCount++
          : hasIncompleteCountryCode = true
      }
    }
    for (let disclaimer of section.querySelectorAll("legal-disclaimer")) {
      let disclaimerCheckbox = disclaimer.querySelector('input[type="checkbox"]'),
        checkboxLabel = disclaimer.querySelector(".apply-flow-input-checkbox__label");
      disclaimerCheckbox
        && !disclaimerCheckbox.disabled
        && checkboxLabel?.textContent?.trim()
        && isElementVisible(checkboxLabel)
        ? controlCount++
        : hasIncompleteDisclaimer = true
    }
  }
  return {
    ready: 1 === contactInputCount && !hasIncompleteCountryCode && !hasIncompleteDisclaimer && !isBusy,
    sectionCount: verificationSections.length,
    headerCount: contactInputCount,
    controlCount: controlCount
  }
}
function waitForOracleApplyFormReady(options = {}) {
  return waitForFormReadiness(getOracleApplyFormReadiness, options)
}
function waitForOracleEmailFormReady(options = {}) {
  return waitForFormReadiness(getOracleEmailFormReadiness, options)
}
async function waitForFormReadiness(getReadiness, options) {
  let{ timeout: timeout = 2e4, settleMs: settleMs = 400, interval: interval = 200 } = options,
    startPathname = window.location.pathname,
    startTime = Date.now(),
    lastSignature = "",
    stableSince = startTime;
  for (; Date.now() - startTime <= timeout
    && ((0, _cancellation.checkpoint)(),
      !(0, _applicationState.isOracleAlreadyAppliedPage)() && window.location.pathname === startPathname);) {
    let readiness = getReadiness(),
      signature = readiness.ready ? `${readiness.sectionCount}:${readiness.headerCount}:${readiness.controlCount}` : "";
    if (signature && signature === lastSignature || (stableSince = Date.now()),
      (lastSignature = signature) && Date.now() - stableSince >= settleMs) return true;
    let remainingMs = timeout - (Date.now() - startTime);
    if (remainingMs <= 0) break;
    await (0, _cancellation.cancellableDelay)(Math.min(interval, remainingMs))
  }
  return false
}
