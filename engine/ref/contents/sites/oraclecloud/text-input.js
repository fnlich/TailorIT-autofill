var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "repeatsOracleBasePostalCode",
    () => repeatsOracleBasePostalCode
  ),
  parcelHelpers.export(
    exports,
    "hasCommittedOracleEmailValue",
    () => hasCommittedOracleEmailValue
  ),
  parcelHelpers.export(exports, "fillOracleTextInput", () => fillOracleTextInput);
var _messaging = require("@plasmohq/messaging");
function repeatsOracleBasePostalCode(input, value) {
  if (input?.tagName !== "INPUT" || "text" !== input.type || "longPostalCode" !== input.name) return false;
  let labelText = input.closest(".input-row")?.querySelector(".input-row__label")?.textContent?.replace(
      /\s+/g,
      " "
    )
    .trim();
  if ("ZIP+4" !== labelText && "Postal Code Extension" !== labelText) return false;
  let flowBlock = input.closest("apply-flow-block, quick-apply-flow-block");
  if (!flowBlock) return false;
  let countryInputs = flowBlock.querySelectorAll('input[name="country"]'),
    postalCodeInputs = flowBlock.querySelectorAll('input[name="postalCode"]');
  if (1 !== countryInputs.length
    || 1 !== postalCodeInputs.length
    || !/^(United States|United States of America|US|USA)$/i.test(countryInputs[0].value.trim()))
    return false;
  let normalizedValue = String(value ?? "").trim();
  return /^\d{5}$/.test(normalizedValue) && normalizedValue === postalCodeInputs[0].value.trim()
}
function hasCommittedOracleEmailValue(input) {
  if (input?.tagName !== "INPUT" || "email" !== input.type || "string" != typeof input.value || !input.value.trim())
    return false;
  let committedValue = input.value,
    inputName = input.name,
    inputForm = input.form,
    inputId = input.id,
    ownerDoc = input.ownerDocument,
    parentEl = input.parentElement,
    flowBlock = input.closest("quick-apply-flow-block"),
    applyFlowBlock = flowBlock?.querySelector(":scope > .apply-flow-block"),
    isSameInput = () => input.name === inputName
      && input.form === inputForm
      && input.id === inputId
      && "email" === input.type
      && input.ownerDocument === ownerDoc
      && input.parentElement === parentEl
      && input.value === committedValue
      && input.closest("quick-apply-flow-block") === flowBlock
      && (!flowBlock
        || flowBlock.querySelector(":scope > .apply-flow-block") === applyFlowBlock && !!applyFlowBlock?.contains(input)),
    isValidAndVisible = () => {
      if (!input.isConnected
        || input.closest('.input-row--invisible, [hidden], [aria-hidden="true"], [inert]')
        || "true" === input.getAttribute("aria-invalid")
        || input.closest(".input-row")?.classList?.contains("input-row--invalid")
        || input.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== true)
        return false;
      let rect = input.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && input.validity?.valid !== false && input.checkValidity()
    };
  if (!isSameInput() || !isValidAndVisible()) return false;
  let probeInput = input.cloneNode(false);
  return probeInput.disabled = false,
    probeInput.readOnly = false,
    probeInput.value = committedValue,
    (!(input.minLength >= 0) || !(committedValue.length < input.minLength))
      && (!(input.maxLength >= 0) || !(committedValue.length > input.maxLength))
      && !!probeInput.checkValidity()
      && isSameInput()
      && isValidAndVisible()
}
function createProfileTextCommitCheck(input, expectedValue) {
  let isTextField = input?.tagName === "TEXTAREA" || input?.tagName === "INPUT" && /^(text|search|url)$/.test(input.type);
  if (!isTextField || !expectedValue || "combobox" === input.getAttribute("role") || input.closest("quick-apply-flow-block"))
    return;
  let formContainerSelector = "timeline-form-builder.timeline-form-dialog__content, .profile-item-content--form",
    formContainer = input.closest(formContainerSelector);
  if (!formContainer
    || formContainer.matches(".profile-item-content--form")
      && input.closest("form-builder")?.parentElement !== formContainer)
    return;
  let parentEl = input.parentElement,
    ownerDoc = input.ownerDocument,
    inputName = input.name,
    inputId = input.id,
    inputType = input.type,
    inputForm = input.form,
    isSameInput = () => input.isConnected
      && formContainer.isConnected
      && input.parentElement === parentEl
      && input.ownerDocument === ownerDoc
      && input.name === inputName
      && input.id === inputId
      && input.type === inputType
      && input.form === inputForm
      && formContainer.contains(input)
      && "combobox" !== input.getAttribute("role")
      && input.closest(formContainerSelector) === formContainer
      && (!formContainer.matches(".profile-item-content--form")
        || input.closest("form-builder")?.parentElement === formContainer)
      && !input.closest("quick-apply-flow-block");
  return () => {
    if (!isSameInput()
      || input.value !== expectedValue
      || input.disabled
      || input.readOnly
      || input.matches(":disabled")
      || input.closest('.input-row--invisible, [hidden], [aria-hidden="true"], [inert], [aria-disabled="true"]')
      || input.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== true
      || formContainer.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== true)
      return false;
    let inputRect = input.getBoundingClientRect(),
      containerRect = formContainer.getBoundingClientRect();
    return inputRect.width > 0
      && inputRect.height > 0
      && containerRect.width > 0
      && containerRect.height > 0
      && input.validity.valid
      && input.checkValidity()
      && isSameInput()
      && input.value === expectedValue
  }
}
async function fillOracleTextInput(input, value, fillInput, sleep = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  if (repeatsOracleBasePostalCode(input, value)) return false;
  if (hasCommittedOracleEmailValue(input)) return true;
  let initialName = input?.name,
    initialForm = input?.form,
    initialType = input?.type,
    isCommitted = createProfileTextCommitCheck(input, String(value ?? "")),
    wasInvalid = input?.getAttribute?.("aria-invalid") === "true",
    fillResult = await fillInput(input, value);
  if (false !== fillResult) return fillResult;
  if ("tel" !== initialType) {
    let confirmCommittedText = async() => {
      if (!isCommitted?.() || "true" === input.getAttribute("aria-invalid")) return false;
      try {
        let response = await (0, _messaging.sendToBackground)({
          name: "readOracleCommittedText",
          body: { id: input.id, name: input.name, value: String(value ?? "") }
        });
        return response?.committed === true && isCommitted() && "true" !== input.getAttribute("aria-invalid")
      } catch {
        return false
      }
    };
    if (!isCommitted || !isCommitted()) return false;
    if (!wasInvalid && "true" !== input.getAttribute("aria-invalid")) return confirmCommittedText();
    for (let attempt = 0; attempt < 15 && (await sleep(100), isCommitted()); attempt++)
      if ("true" !== input.getAttribute("aria-invalid")) {
        let retryResult = await fillInput(input, value);
        if (!isCommitted() || "true" === input.getAttribute("aria-invalid")) return false;
        return false === retryResult ? confirmCommittedText() : retryResult
      }
    return false
  }
  let expectedDigits = String(value ?? "").replace(/\D/g, ""),
    hasExpectedDigits = () => expectedDigits.length > 0 && String(input.value ?? "").replace(/\D/g, "") === expectedDigits,
    isEditable = () => {
      if (!input.isConnected || input.disabled || input.readOnly || input.matches(":disabled")) return false;
      for (let ancestor = input; ancestor; ancestor = ancestor.parentElement)
        if (ancestor.hasAttribute("inert") || "true" === ancestor.getAttribute("aria-disabled")) return false;
      return true
    };
  if (!isEditable()
    || input.name !== initialName
    || input.form !== initialForm
    || input.type !== initialType
    || !hasExpectedDigits()
    || "true" !== input.getAttribute("aria-invalid")
    || !input.checkValidity())
    return false;
  for (let attempt = 0; attempt < 15
    && (await sleep(100),
      isEditable()
        && input.name === initialName
        && input.form === initialForm
        && "tel" === input.type
        && hasExpectedDigits()
        && input.checkValidity()); attempt++)
    if ("true" !== input.getAttribute("aria-invalid")) return fillInput(input, value);
  return false
}
