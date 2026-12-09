import { sendToBackground } from "../../platform/messaging";
import { FORM_CONTAINER_SELECTOR } from "../../constants/sites/oraclecloud";
export function repeatsOracleBasePostalCode(input, value) {
  if (input?.tagName !== "INPUT" || input.type !== "text" || input.name !== "longPostalCode") return false;
  const labelText = input.closest(".input-row")?.querySelector(".input-row__label")?.textContent?.replace(/\s+/g, " ").trim();
  if (labelText !== "ZIP+4" && labelText !== "Postal Code Extension") return false;
  const flowBlock = input.closest("apply-flow-block, quick-apply-flow-block");
  if (!flowBlock) return false;
  const countryInputs = flowBlock.querySelectorAll('input[name="country"]');
  const postalCodeInputs = flowBlock.querySelectorAll('input[name="postalCode"]');
  if (countryInputs.length !== 1 || postalCodeInputs.length !== 1 || !/^(United States|United States of America|US|USA)$/i.test(countryInputs[0].value.trim())) return false;
  const normalizedValue = String(value ?? "").trim();
  return /^\d{5}$/.test(normalizedValue) && normalizedValue === postalCodeInputs[0].value.trim();
}
export function hasCommittedOracleEmailValue(input) {
  if (input?.tagName !== "INPUT" || input.type !== "email" || typeof input.value !== "string" || !input.value.trim()) return false;
  const committedValue = input.value;
  const inputName = input.name;
  const inputForm = input.form;
  const inputId = input.id;
  const ownerDoc = input.ownerDocument;
  const parentEl = input.parentElement;
  const flowBlock = input.closest("quick-apply-flow-block");
  const applyFlowBlock = flowBlock?.querySelector(":scope > .apply-flow-block");
  const isSameInput = () => input.name === inputName && input.form === inputForm && input.id === inputId && input.type === "email" && input.ownerDocument === ownerDoc && input.parentElement === parentEl && input.value === committedValue && input.closest("quick-apply-flow-block") === flowBlock && (!flowBlock || flowBlock.querySelector(":scope > .apply-flow-block") === applyFlowBlock && !!applyFlowBlock?.contains(input));
  const isValidAndVisible = () => {
    if (!input.isConnected || input.closest('.input-row--invisible, [hidden], [aria-hidden="true"], [inert]') || input.getAttribute("aria-invalid") === "true" || input.closest(".input-row")?.classList?.contains("input-row--invalid") || input.checkVisibility?.({
      checkOpacity: true,
      checkVisibilityCSS: true
    }) !== true) return false;
    const rect = input.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && input.validity?.valid !== false && input.checkValidity();
  };
  if (!isSameInput() || !isValidAndVisible()) return false;
  const probeInput = input.cloneNode(false);
  probeInput.disabled = false;
  probeInput.readOnly = false;
  probeInput.value = committedValue;
  return (!(input.minLength >= 0) || !(committedValue.length < input.minLength)) && (!(input.maxLength >= 0) || !(committedValue.length > input.maxLength)) && !!probeInput.checkValidity() && isSameInput() && isValidAndVisible();
}
function createProfileTextCommitCheck(input, expectedValue) {
  const isTextField = input?.tagName === "TEXTAREA" || input?.tagName === "INPUT" && /^(text|search|url)$/.test(input.type);
  if (!isTextField || !expectedValue || input.getAttribute("role") === "combobox" || input.closest("quick-apply-flow-block")) return;
  const formContainer = input.closest(FORM_CONTAINER_SELECTOR);
  if (!formContainer || formContainer.matches(".profile-item-content--form") && input.closest("form-builder")?.parentElement !== formContainer) return;
  const parentEl = input.parentElement;
  const ownerDoc = input.ownerDocument;
  const inputName = input.name;
  const inputId = input.id;
  const inputType = input.type;
  const inputForm = input.form;
  const isSameInput = () => input.isConnected && formContainer.isConnected && input.parentElement === parentEl && input.ownerDocument === ownerDoc && input.name === inputName && input.id === inputId && input.type === inputType && input.form === inputForm && formContainer.contains(input) && input.getAttribute("role") !== "combobox" && input.closest(FORM_CONTAINER_SELECTOR) === formContainer && (!formContainer.matches(".profile-item-content--form") || input.closest("form-builder")?.parentElement === formContainer) && !input.closest("quick-apply-flow-block");
  return () => {
    if (!isSameInput() || input.value !== expectedValue || input.disabled || input.readOnly || input.matches(":disabled") || input.closest('.input-row--invisible, [hidden], [aria-hidden="true"], [inert], [aria-disabled="true"]') || input.checkVisibility?.({
      checkOpacity: true,
      checkVisibilityCSS: true
    }) !== true || formContainer.checkVisibility?.({
      checkOpacity: true,
      checkVisibilityCSS: true
    }) !== true) return false;
    const inputRect = input.getBoundingClientRect();
    const containerRect = formContainer.getBoundingClientRect();
    return inputRect.width > 0 && inputRect.height > 0 && containerRect.width > 0 && containerRect.height > 0 && input.validity.valid && input.checkValidity() && isSameInput() && input.value === expectedValue;
  };
}
export async function fillOracleTextInput(input, value, fillInput, sleep = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  if (repeatsOracleBasePostalCode(input, value)) return false;
  if (hasCommittedOracleEmailValue(input)) return true;
  const initialName = input?.name;
  const initialForm = input?.form;
  const initialType = input?.type;
  const isCommitted = createProfileTextCommitCheck(input, String(value ?? ""));
  const wasInvalid = input?.getAttribute?.("aria-invalid") === "true";
  const fillResult = await fillInput(input, value);
  if (fillResult !== false) return fillResult;
  if (initialType !== "tel") {
    const confirmCommittedText = async () => {
      if (!isCommitted?.() || input.getAttribute("aria-invalid") === "true") return false;
      try {
        const response = await sendToBackground({
          name: "readOracleCommittedText",
          body: {
            id: input.id,
            name: input.name,
            value: String(value ?? "")
          }
        });
        return response?.committed === true && isCommitted() && input.getAttribute("aria-invalid") !== "true";
      } catch {
        return false;
      }
    };
    if (!isCommitted || !isCommitted()) return false;
    if (!wasInvalid && input.getAttribute("aria-invalid") !== "true") return confirmCommittedText();
    for (let attempt = 0; attempt < 15 && (await sleep(100), isCommitted()); attempt++) if (input.getAttribute("aria-invalid") !== "true") {
      const retryResult = await fillInput(input, value);
      if (!isCommitted() || input.getAttribute("aria-invalid") === "true") return false;
      return retryResult === false ? confirmCommittedText() : retryResult;
    }
    return false;
  }
  const expectedDigits = String(value ?? "").replace(/\D/g, "");
  const hasExpectedDigits = () => expectedDigits.length > 0 && String(input.value ?? "").replace(/\D/g, "") === expectedDigits;
  const isEditable = () => {
    if (!input.isConnected || input.disabled || input.readOnly || input.matches(":disabled")) return false;
    for (let ancestor = input; ancestor; ancestor = ancestor.parentElement) if (ancestor.hasAttribute("inert") || ancestor.getAttribute("aria-disabled") === "true") return false;
    return true;
  };
  if (!isEditable() || input.name !== initialName || input.form !== initialForm || input.type !== initialType || !hasExpectedDigits() || input.getAttribute("aria-invalid") !== "true" || !input.checkValidity()) return false;
  for (let attempt = 0; attempt < 15 && (await sleep(100), isEditable() && input.name === initialName && input.form === initialForm && input.type === "tel" && hasExpectedDigits() && input.checkValidity()); attempt++) if (input.getAttribute("aria-invalid") !== "true") return fillInput(input, value);
  return false;
}
