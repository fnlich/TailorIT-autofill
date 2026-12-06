var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillOracleQuickCheckboxField",
    () => fillOracleQuickCheckboxField
  );
var _observer = require("~contents/methods/observer"),
  _operations = require("~contents/sites/oraclecloud/operations"),
  _url = require("~contents/sites/oraclecloud/url"),
  _checkboxState = require("./checkbox-state");
function isRendered(element) {
  if (!element.isConnected) return false;
  let rect = element.getBoundingClientRect(),
    style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && "none" !== style.display && "hidden" !== style.visibility && "0" !== style.opacity
}
function isInteractable(element) {
  if (!element.isConnected || element.matches(":disabled") || element.disabled || element.readOnly) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (null !== ancestor.getAttribute("inert") || "true" === ancestor.getAttribute("aria-disabled")) return false;
  return true
}
async function declineMarketingConsent(rule, values) {
  let normalizeText = text => String(text ?? "").replace(/\s+/g, " ").trim();
  if (!/^(?:I agree to receive (?:updates about new job opportunities|marketing communications|job campaign communications|recruiting and job opportunity related marketing communications|e-mail updates on any new job offers published by the Eni Group)\.?|I agree to be included in DNV's Talent Pool to be considered for and be contacted about future career opportunities and to receive \(as defined by you in your system preferences\) automated Job Alerts \(in accordance with the Data Retention & Talent Pool section of our Privacy Statement\)\.)$/i.test(normalizeText(rule.label))
    || 1 !== values.length
    || !/^(no|false|0)$/i.test(normalizeText(values[0])))
    return null;
  if (rule.required || rule.$checkboxs?.length !== 1) return false;
  let checkbox = rule.$checkboxs[0];
  if ("INPUT" !== checkbox.tagName
    || "checkbox" !== checkbox.type
    || checkbox.required
    || "true" === checkbox.getAttribute("aria-required")
    || !isInteractable(checkbox))
    return false;
  let flowBlock = checkbox.closest("apply-flow-block, quick-apply-flow-block"),
    labels = Array.from(checkbox.labels || []);
  if (!flowBlock || 1 !== labels.length) return false;
  let checkboxLabel = labels[0],
    checkboxButtons = Array.from(checkboxLabel.querySelectorAll(".apply-flow-input-checkbox__button"));
  if (!checkboxLabel.classList.contains("apply-flow-input-checkbox")
    || checkboxLabel.control !== checkbox
    || normalizeText(checkboxLabel.textContent).toLowerCase() !== normalizeText(rule.label).toLowerCase()
    || 1 !== checkboxButtons.length
    || !flowBlock.contains(checkboxLabel))
    return false;
  let checkboxButton = checkboxButtons[0],
    isNestedInLabel = checkbox.parentElement === checkboxLabel && 1 === checkboxLabel.querySelectorAll("input").length,
    isSiblingLabel = !!checkbox.id && checkbox.nextElementSibling === checkboxLabel && checkboxLabel.htmlFor === checkbox.id;
  if (!isNestedInLabel && !isSiblingLabel) return false;
  let usesCheckedClass = (checkboxButton.getAttribute("data-bind") || "").includes("apply-flow-input-checkbox__button--checked"),
    usesNativeCheckedBinding = isSiblingLabel
      && !checkboxButton.getAttribute("data-bind")
      && /\bchecked\s*:/.test(checkbox.getAttribute("data-bind") || "");
  if (!usesCheckedClass && !usesNativeCheckedBinding) return false;
  let readVisualChecked = () => {
      if (usesCheckedClass) return checkboxButton.classList.contains("apply-flow-input-checkbox__button--checked");
      let beforeStroke = (0, _checkboxState.readNativeCheckboxStroke)(checkboxButton, "::before"),
        afterStroke = (0, _checkboxState.readNativeCheckboxStroke)(checkboxButton, "::after");
      return null !== beforeStroke && beforeStroke === afterStroke ? beforeStroke : null
    },
    isStructureIntact = () => isInteractable(checkbox)
      && isInteractable(checkboxButton)
      && isRendered(checkboxLabel)
      && isRendered(checkboxButton)
      && checkbox.closest("apply-flow-block, quick-apply-flow-block") === flowBlock
      && flowBlock.contains(checkboxLabel)
      && checkboxLabel.control === checkbox
      && checkbox.labels?.length === 1
      && checkbox.labels[0] === checkboxLabel
      && 1 === checkboxLabel.querySelectorAll(".apply-flow-input-checkbox__button").length
      && checkboxLabel.querySelector(".apply-flow-input-checkbox__button") === checkboxButton
      && (isNestedInLabel
        ? checkbox.parentElement === checkboxLabel && 1 === checkboxLabel.querySelectorAll("input").length
        : checkbox.nextElementSibling === checkboxLabel && checkboxLabel.htmlFor === checkbox.id);
  if (!isStructureIntact() || readVisualChecked() !== checkbox.checked) return false;
  if (!checkbox.checked) return true;
  checkboxButton.click();
  let isUnchecked = await (0, _observer.waitForCondition)(
    () => !isStructureIntact() || !checkbox.checked && false === readVisualChecked(),
    { timeout: 1e3, interval: 50, observeTarget: checkbox.ownerDocument.body }
  );
  return isUnchecked && isStructureIntact() && !checkbox.checked && false === readVisualChecked()
}
async function fillOracleQuickCheckboxField(rule, value) {
  let values = Array.isArray(value) ? value : [value],
    consentResult = await declineMarketingConsent(rule, values);
  if (null !== consentResult) return consentResult;
  let wantsUnchecked = 1 === values.length && /^(no|false|0)$/.test(String(values[0]).trim().toLowerCase()),
    normalizeText = text => String(text ?? "").trim().replace(/\s+/g, " ").toLowerCase(),
    wantsChecked = 1 === values.length
      && (/^(yes|true|1)$/.test(String(values[0]).trim().toLowerCase())
        || !wantsUnchecked
          && rule.options?.length === 1
          && !!normalizeText(rule.options[0])
          && normalizeText(values[0]) === normalizeText(rule.options[0]));
  if (!(0, _url.isOracleQuickApplySectionPath)(window.location.pathname)
    || rule.$checkboxs?.length !== 1
    || !wantsUnchecked && !wantsChecked)
    return (0, _operations.fillCheckBoxesField)(rule, value);
  let checkbox = rule.$checkboxs[0],
    quickBlock = checkbox.closest("quick-apply-flow-block"),
    inputRow = checkbox.closest(".input-row"),
    flowBlock = quickBlock?.querySelector(":scope > .apply-flow-block");
  if (wantsChecked) {
    let siblingLabels = checkbox.id && inputRow
        ? Array.from(inputRow.querySelectorAll("label.apply-flow-input-checkbox"))
          .filter(label => label.getAttribute("for") === checkbox.id)
        : [],
      labelButtons = 1 === siblingLabels.length ? siblingLabels[0].querySelectorAll(".apply-flow-input-checkbox__button") : [];
    if (!quickBlock
      || 1 !== siblingLabels.length
      || 1 !== labelButtons.length
      || checkbox.parentElement !== siblingLabels[0].parentElement
      || checkbox.nextElementSibling !== siblingLabels[0]
      || labelButtons[0].getAttribute("data-bind")
      || !/\bchecked\s*:/.test(checkbox.getAttribute("data-bind") || ""))
      return (0, _operations.fillCheckBoxesField)(rule, value)
  }
  if ("INPUT" !== checkbox.tagName
    || "checkbox" !== checkbox.type
    || !checkbox.id
    || !quickBlock
    || !inputRow
    || !flowBlock
    || !isInteractable(checkbox)
    || checkbox.closest(".input-row--invisible")
    || inputRow.closest("quick-apply-flow-block") !== quickBlock
    || !flowBlock.contains(checkbox)
    || !flowBlock.contains(inputRow)
    || !isRendered(flowBlock)
    || !isRendered(inputRow))
    return false;
  let checkboxLabels = Array.from(inputRow.querySelectorAll("label.apply-flow-input-checkbox"))
    .filter(label => label.getAttribute("for") === checkbox.id);
  if (1 !== checkboxLabels.length) return false;
  let checkboxLabel = checkboxLabels[0],
    checkboxButtons = Array.from(checkboxLabel.querySelectorAll(".apply-flow-input-checkbox__button"));
  if (1 !== checkboxButtons.length) return false;
  let checkboxButton = checkboxButtons[0],
    checkboxId = checkbox.id,
    checkboxName = checkbox.name,
    checkboxForm = checkbox.form,
    isStructureIntact = () => checkbox.id === checkboxId
      && checkbox.name === checkboxName
      && "checkbox" === checkbox.type
      && checkbox.form === checkboxForm
      && isInteractable(checkbox)
      && checkbox.closest("quick-apply-flow-block") === quickBlock
      && checkbox.closest(".input-row") === inputRow
      && quickBlock.querySelector(":scope > .apply-flow-block") === flowBlock
      && flowBlock.contains(checkbox)
      && flowBlock.contains(checkboxLabel)
      && flowBlock.contains(checkboxButton)
      && checkboxLabel.getAttribute("for") === checkboxId
      && checkboxLabel.closest(".input-row") === inputRow
      && checkboxLabel.closest("quick-apply-flow-block") === quickBlock
      && checkboxButton.closest("label.apply-flow-input-checkbox") === checkboxLabel
      && isInteractable(checkboxButton)
      && isRendered(flowBlock)
      && isRendered(inputRow)
      && isRendered(checkboxLabel)
      && isRendered(checkboxButton),
    usesNativeCheckedBinding = () => checkbox.parentElement === checkboxLabel.parentElement
      && checkbox.nextElementSibling === checkboxLabel
      && !checkboxButton.getAttribute("data-bind")
      && /\bchecked\s*:/.test(checkbox.getAttribute("data-bind") || "");
  if (wantsChecked && !usesNativeCheckedBinding()) return (0, _operations.fillCheckBoxesField)(rule, value);
  let canReadNativeStroke = usesNativeCheckedBinding()
    && null !== (0, _checkboxState.readNativeCheckboxStroke)(checkboxButton, "::before")
    && null !== (0, _checkboxState.readNativeCheckboxStroke)(checkboxButton, "::after");
  if (usesNativeCheckedBinding() && !canReadNativeStroke) return false;
  let usesCheckedClass = checkboxButton.classList.contains("apply-flow-input-checkbox__button--checked")
    || /\bcss\s*:/.test(checkboxButton.getAttribute("data-bind") || "")
      && (checkboxButton.getAttribute("data-bind") || "").includes("apply-flow-input-checkbox__button--checked");
  if (!canReadNativeStroke && !usesCheckedClass) return false;
  let readVisualChecked = () => {
    if (!canReadNativeStroke) return checkboxButton.classList.contains("apply-flow-input-checkbox__button--checked");
    if (!usesNativeCheckedBinding()) return null;
    let beforeStroke = (0, _checkboxState.readNativeCheckboxStroke)(checkboxButton, "::before"),
      afterStroke = (0, _checkboxState.readNativeCheckboxStroke)(checkboxButton, "::after");
    return null !== beforeStroke && beforeStroke === afterStroke ? beforeStroke : null
  };
  if (!isStructureIntact() || checkbox.checked !== readVisualChecked()) return false;
  let targetChecked = wantsChecked;
  if (checkbox.checked === targetChecked) return true;
  checkboxButton.click();
  let structureChanged = false,
    isSettled = await (0, _observer.waitForCondition)(() => isStructureIntact()
      ? checkbox.checked === targetChecked && readVisualChecked() === targetChecked
      : (structureChanged = true, true), {
      timeout: 1e3,
      interval: 50,
      observeTarget: checkbox.ownerDocument?.body || document.body
    });
  return isSettled
    && !structureChanged
    && isStructureIntact()
    && checkbox.checked === targetChecked
    && readVisualChecked() === targetChecked
}
