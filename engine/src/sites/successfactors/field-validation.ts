import { FIELD_CONTAINER_SELECTOR, VALIDATION_MESSAGE_SELECTOR, SALARY_EXPECT_ID } from "../../constants/sites/successfactors";
function readLengthLimit(input, attributeName) {
  const attributeValue = input.getAttribute(attributeName);
  if (attributeValue !== null && /^\d+$/.test(attributeValue.trim()) && Number.isSafeInteger(Number(attributeValue))) return Number(attributeValue);
  const propertyValue = attributeName === "maxlength" ? input.maxLength : input.minLength;
  return Number.isInteger(propertyValue) && propertyValue >= 0 ? propertyValue : null;
}
export function isSuccessFactorsTextWithinLimits(input, text) {
  const maxLength = readLengthLimit(input, "maxlength");
  const minLength = readLengthLimit(input, "minlength");
  return (maxLength === null || text.length <= maxLength) && (minLength === null || text.length === 0 || text.length >= minLength);
}
export function getSuccessFactorsTextDescription(input) {
  const descriptions = [];
  const maxLength = readLengthLimit(input, "maxlength");
  const minLength = readLengthLimit(input, "minlength");
  if (maxLength !== null) descriptions.push(`Maximum length: ${maxLength} characters.`);
  if (minLength !== null && minLength > 0) descriptions.push(`Minimum length: ${minLength} characters.`);
  const pattern = input.getAttribute("pattern");
  if (pattern) descriptions.push(`Required format (regular expression): ${pattern}.`);
  const inputType = input.getAttribute("type")?.toLowerCase();
  if (inputType === "currency") descriptions.push("Enter a numeric currency amount.");else if (inputType === "email") descriptions.push("Enter an email address.");else if (inputType === "tel") descriptions.push("Enter a telephone number.");else if (inputType === "url") descriptions.push("Enter a URL.");else if (inputType === "number") descriptions.push("Enter a numeric value.");
  return descriptions.join(" ");
}
function getParentOrHost(node) {
  return node.parentElement ? node.parentElement : node.getRootNode?.()?.host || null;
}
function isElementVisible(element) {
  if (element.isConnected === false) return false;
  for (let current = element; current; current = getParentOrHost(current)) {
    if (current.getAttribute("hidden") !== null || current.getAttribute("aria-hidden") === "true") return false;
    const style = current.ownerDocument?.defaultView?.getComputedStyle(current);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
  }
  return !element.getClientRects || element.getClientRects().length > 0;
}
function isVisibleMessage(element) {
  return !!element && !!element.textContent?.trim() && isElementVisible(element);
}
function findElementById(element, id) {
  const rootNode = element.getRootNode?.();
  return rootNode?.getElementById?.(id) || element.ownerDocument?.getElementById?.(id) || null;
}
export function hasSuccessFactorsFieldValidationError(input) {
  let fieldContainer = input.closest?.(FIELD_CONTAINER_SELECTOR);
  if (!fieldContainer) {
    const host = input.getRootNode?.()?.host;
    fieldContainer = host?.closest?.(FIELD_CONTAINER_SELECTOR) || host || null;
  }
  for (let current = input; current; current = getParentOrHost(current)) {
    const ariaInvalid = current.getAttribute("aria-invalid");
    if (ariaInvalid && ariaInvalid !== "false" || /(?:^|\s)invalidInput(?:\s|$)/.test(current.getAttribute("class") || "")) return true;
    if (current === fieldContainer || !fieldContainer) break;
  }
  for (const attributeName of ["aria-errormessage", "aria-describedby"]) {
    const ids = input.getAttribute(attributeName)?.trim().split(/\s+/) || [];
    for (const id of ids) {
      const messageElement = findElementById(input, id);
      if (isVisibleMessage(messageElement) && (attributeName === "aria-errormessage" || messageElement.matches?.(VALIDATION_MESSAGE_SELECTOR))) return true;
    }
  }
  return !!fieldContainer && Array.from(fieldContainer.querySelectorAll(VALIDATION_MESSAGE_SELECTOR)).some(isVisibleMessage);
}
function isNumericAmountInput(input) {
  const inputType = input.getAttribute("type")?.toLowerCase() || "text";
  if (inputType === "currency" || inputType === "number") return true;
  if (inputType !== "text") return false;
  return input.tagName === "INPUT" && input.getAttribute("id") === SALARY_EXPECT_ID && input.getAttribute("name") === SALARY_EXPECT_ID || ["id", "name"].some(attributeName => ["tor__fdesireSalary", "tor__fminAnnualSal"].includes(input.getAttribute(attributeName) || ""));
}
function normalizeNumericAmount(text) {
  if (!/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text) && !/^[+-]?[1-9]\d{0,2}(?:,\d{3})+\.\d{2}$/.test(text)) return null;
  const isNegative = text.startsWith("-");
  const unsignedText = text.replace(/^[+-]/, "").replace(/,/g, "");
  const [integerPart, fractionPart = ""] = unsignedText.split(".");
  const trimmedFraction = fractionPart.replace(/0+$/, "");
  const normalized = integerPart + (trimmedFraction ? "." + trimmedFraction : "");
  return isNegative && normalized !== "0" ? "-" + normalized : normalized;
}
function matchesExpectedValue(input, expectedValue) {
  if (input.value === expectedValue) return true;
  const inputId = input.getAttribute("id");
  const isPlainInput = !["role", "pattern", "inputmode"].some(attributeName => input.getAttribute(attributeName) !== null);
  if (isPlainInput && inputId === input.getAttribute("name") && (input.tagName === "INPUT" && input.getAttribute("type")?.toLowerCase() === "text" && inputId === "tor__fcustShift" || input.tagName === "TEXTAREA" && inputId === "tor__fcustJobExperienceSummary") && input.value === expectedValue.replace(/\u2013/g, "-")) return true;
  if (input.tagName === "TEXTAREA" && isPlainInput) {
    const normalizeQuotes = text => text.replace(/[\u2018\u2019]/g, "'");
    if (normalizeQuotes(input.value) === normalizeQuotes(expectedValue)) return true;
  }
  if (!isNumericAmountInput(input)) return false;
  const actualAmount = normalizeNumericAmount(input.value);
  const expectedAmount = normalizeNumericAmount(expectedValue);
  return actualAmount !== null && expectedAmount !== null && actualAmount === expectedAmount;
}
export function isSuccessFactorsTextCommitted(input, expectedValue) {
  return input.isConnected !== false && !input.disabled && !input.matches?.(":disabled") && !input.readOnly && input.validity?.valid !== false && matchesExpectedValue(input, expectedValue) && isSuccessFactorsTextWithinLimits(input, input.value) && !hasSuccessFactorsFieldValidationError(input);
}
