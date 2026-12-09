import { fillInputTextField } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { isOracleQuickApplySectionPath } from "./url";
function isEditableInput(input) {
  if (!input.isConnected || input.disabled || input.readOnly || input.matches(":disabled") || input.closest(".input-row--invisible")) return false;
  for (let ancestor = input; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute("inert") !== null || ancestor.getAttribute("aria-disabled") === "true") return false;
  return true;
}
function isElementVisible(element) {
  if (!element.isConnected) return false;
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}
function acceptsValue(input, value) {
  if (input.minLength >= 0 && value.length > 0 && value.length < input.minLength || input.maxLength >= 0 && value.length > input.maxLength) return false;
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  return probeInput.value === value && probeInput.checkValidity() !== false;
}
export async function fillOracleQuickTextField(input, value) {
  const flowBlock = input?.closest("quick-apply-flow-block");
  if (!flowBlock || !isOracleQuickApplySectionPath(window.location.pathname)) return fillInputTextField(input, value);
  const applyFlowBlock = flowBlock.querySelector(":scope > .apply-flow-block");
  const isTextLikeInput = input.tagName === "TEXTAREA" || /^(text|search|url|tel|email|password)$/.test(input.type);
  const text = String(value ?? "");
  if (!isTextLikeInput || !applyFlowBlock || !applyFlowBlock.contains(input) || !isElementVisible(applyFlowBlock) || !isEditableInput(input) || !acceptsValue(input, text)) return false;
  const originalName = input.name;
  const originalType = input.type;
  const originalForm = input.form;
  const isSameField = () => input.name === originalName && input.type === originalType && input.form === originalForm && input.closest("quick-apply-flow-block") === flowBlock && flowBlock.querySelector(":scope > .apply-flow-block") === applyFlowBlock && applyFlowBlock.contains(input);
  const isMarkedInvalid = () => input.getAttribute("aria-invalid") === "true" || input.checkValidity() === false;
  const wasInvalidBefore = isMarkedInvalid();
  const fillResult = await fillInputTextField(input, text);
  const isValueApplied = () => isSameField() && isEditableInput(input) && isElementVisible(applyFlowBlock) && input.value === text && acceptsValue(input, text);
  if (!isValueApplied()) return false;
  const isInvalidAfterFill = isMarkedInvalid();
  if (fillResult !== false && !isInvalidAfterFill) return true;
  if (fillResult === false && !wasInvalidBefore && !isInvalidAfterFill) return false;
  let isFieldLost = false;
  const isValidationSettled = await waitForCondition(() => isValueApplied() ? !isMarkedInvalid() : (isFieldLost = true, true), {
    timeout: 1000,
    interval: 50,
    observeTarget: document.body
  });
  return isValidationSettled && !isFieldLost && isValueApplied() && !isMarkedInvalid();
}
