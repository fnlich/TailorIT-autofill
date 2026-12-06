var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsTextWithinLimits",
    () => isSuccessFactorsTextWithinLimits
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsTextDescription",
    () => getSuccessFactorsTextDescription
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsFieldValidationError",
    () => hasSuccessFactorsFieldValidationError
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsTextCommitted",
    () => isSuccessFactorsTextCommitted
  );
let FIELD_CONTAINER_SELECTOR = ".RCMFormField, .rcmFormElement, .rcmFormQuestionElement, .sapUiFormElement",
  VALIDATION_MESSAGE_SELECTOR = '.rcmValidationMsgArea, .error, .errorMessage, .errorMsg, .fd-form-message--error, .sapMMsgStripError, [role="alert"]';
function readLengthLimit(input, attributeName) {
  let attributeValue = input.getAttribute(attributeName);
  if (null !== attributeValue && /^\d+$/.test(attributeValue.trim()) && Number.isSafeInteger(Number(attributeValue))) return Number(attributeValue);
  let propertyValue = "maxlength" === attributeName ? input.maxLength : input.minLength;
  return Number.isInteger(propertyValue) && propertyValue >= 0 ? propertyValue : null
}
function isSuccessFactorsTextWithinLimits(input, text) {
  let maxLength = readLengthLimit(input, "maxlength"),
    minLength = readLengthLimit(input, "minlength");
  return (null === maxLength || text.length <= maxLength) && (null === minLength || 0 === text.length || text.length >= minLength)
}
function getSuccessFactorsTextDescription(input) {
  let descriptions = [],
    maxLength = readLengthLimit(input, "maxlength"),
    minLength = readLengthLimit(input, "minlength");
  null !== maxLength && descriptions.push(`Maximum length: ${maxLength} characters.`),
    null !== minLength && minLength > 0 && descriptions.push(`Minimum length: ${minLength} characters.`);
  let pattern = input.getAttribute("pattern");
  pattern && descriptions.push(`Required format (regular expression): ${pattern}.`);
  let inputType = input.getAttribute("type")?.toLowerCase();
  return "currency" === inputType
    ? descriptions.push("Enter a numeric currency amount.")
    : "email" === inputType
      ? descriptions.push("Enter an email address.")
      : "tel" === inputType
        ? descriptions.push("Enter a telephone number.")
        : "url" === inputType
          ? descriptions.push("Enter a URL.")
          : "number" === inputType && descriptions.push("Enter a numeric value."),
    descriptions.join(" ")
}
function getParentOrHost(node) {
  return node.parentElement ? node.parentElement : node.getRootNode?.()?.host || null
}
function isElementVisible(element) {
  if (false === element.isConnected) return false;
  for (let current = element; current; current = getParentOrHost(current)) {
    if (null !== current.getAttribute("hidden") || "true" === current.getAttribute("aria-hidden")) return false;
    let style = current.ownerDocument?.defaultView?.getComputedStyle(current);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false
  }
  return !element.getClientRects || element.getClientRects().length > 0
}
function isVisibleMessage(element) {
  return !!element && !!element.textContent?.trim() && isElementVisible(element)
}
function findElementById(element, id) {
  let rootNode = element.getRootNode?.();
  return rootNode?.getElementById?.(id) || element.ownerDocument?.getElementById?.(id) || null
}
function hasSuccessFactorsFieldValidationError(input) {
  let fieldContainer = input.closest?.(FIELD_CONTAINER_SELECTOR);
  if (!fieldContainer) {
    let host = input.getRootNode?.()?.host;
    fieldContainer = host?.closest?.(FIELD_CONTAINER_SELECTOR) || host || null
  }
  for (let current = input; current; current = getParentOrHost(current)) {
    let ariaInvalid = current.getAttribute("aria-invalid");
    if (ariaInvalid && "false" !== ariaInvalid || /(?:^|\s)invalidInput(?:\s|$)/.test(current.getAttribute("class") || ""))
      return true;
    if (current === fieldContainer || !fieldContainer) break
  }
  for (let attributeName of ["aria-errormessage", "aria-describedby"]) {
    let ids = input.getAttribute(attributeName)?.trim().split(/\s+/) || [];
    for (let id of ids) {
      let messageElement = findElementById(input, id);
      if (isVisibleMessage(messageElement)
        && ("aria-errormessage" === attributeName || messageElement.matches?.(VALIDATION_MESSAGE_SELECTOR))) return true
    }
  }
  return !!fieldContainer
    && Array.from(fieldContainer.querySelectorAll(VALIDATION_MESSAGE_SELECTOR)).some(isVisibleMessage)
}
function isNumericAmountInput(input) {
  let inputType = input.getAttribute("type")?.toLowerCase() || "text";
  if ("currency" === inputType || "number" === inputType) return true;
  if ("text" !== inputType) return false;
  let salaryExpectId = "tor__fcust_salaryExpect";
  return "INPUT" === input.tagName
      && input.getAttribute("id") === salaryExpectId
      && input.getAttribute("name") === salaryExpectId
    || ["id", "name"].some(attributeName => ["tor__fdesireSalary", "tor__fminAnnualSal"].includes(input.getAttribute(attributeName) || ""))
}
function normalizeNumericAmount(text) {
  if (!/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text) && !/^[+-]?[1-9]\d{0,2}(?:,\d{3})+\.\d{2}$/.test(text))
    return null;
  let isNegative = text.startsWith("-"),
    unsignedText = text.replace(/^[+-]/, "").replace(/,/g, ""),
    [integerPart, fractionPart = ""] = unsignedText.split("."),
    trimmedFraction = fractionPart.replace(/0+$/, ""),
    normalized = integerPart + (trimmedFraction ? "." + trimmedFraction : "");
  return isNegative && "0" !== normalized ? "-" + normalized : normalized
}
function matchesExpectedValue(input, expectedValue) {
  if (input.value === expectedValue) return true;
  let inputId = input.getAttribute("id"),
    isPlainInput = !["role", "pattern", "inputmode"].some(attributeName => null !== input.getAttribute(attributeName));
  if (isPlainInput
    && inputId === input.getAttribute("name")
    && ("INPUT" === input.tagName && input.getAttribute("type")?.toLowerCase() === "text" && "tor__fcustShift" === inputId
      || "TEXTAREA" === input.tagName && "tor__fcustJobExperienceSummary" === inputId)
    && input.value === expectedValue.replace(/\u2013/g, "-"))
    return true;
  if ("TEXTAREA" === input.tagName && isPlainInput) {
    let normalizeQuotes = text => text.replace(/[\u2018\u2019]/g, "'");
    if (normalizeQuotes(input.value) === normalizeQuotes(expectedValue)) return true
  }
  if (!isNumericAmountInput(input)) return false;
  let actualAmount = normalizeNumericAmount(input.value),
    expectedAmount = normalizeNumericAmount(expectedValue);
  return null !== actualAmount && null !== expectedAmount && actualAmount === expectedAmount
}
function isSuccessFactorsTextCommitted(input, expectedValue) {
  return false !== input.isConnected
    && !input.disabled
    && !input.matches?.(":disabled")
    && !input.readOnly
    && input.validity?.valid !== false
    && matchesExpectedValue(input, expectedValue)
    && isSuccessFactorsTextWithinLimits(input, input.value)
    && !hasSuccessFactorsFieldValidationError(input)
}
