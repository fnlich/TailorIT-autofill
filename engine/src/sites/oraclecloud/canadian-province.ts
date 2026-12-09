import { STATE_MAP } from "../../constants/general";
import { checkpoint } from "../../fill/methods/cancellation";
import { CANADIAN_PROVINCE_CODES } from "../../constants/sites/shared";
const normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
export function getOracleCanadianProvinceCode(value) {
  const upperValue = value.trim().toUpperCase();
  return CANADIAN_PROVINCE_CODES.has(upperValue) ? upperValue : Object.entries(STATE_MAP).find(([code, provinceName]) => CANADIAN_PROVINCE_CODES.has(code) && normalizeText(provinceName) === normalizeText(value))?.[0];
}
export function findOracleCanadianProvinceOption(answer, options) {
  const provinceCode = getOracleCanadianProvinceCode(answer);
  if (!provinceCode) return -1;
  const matchingIndexes = options.flatMap((option, index) => getOracleCanadianProvinceCode(option) === provinceCode ? [index] : []);
  return matchingIndexes.length === 1 ? matchingIndexes[0] : -1;
}
function isVisibleElement(element) {
  if (!element.isConnected || element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible') || element.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) !== true) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
function getProvinceFieldContext(input) {
  if (input.name !== "region3" || input.getAttribute("role") !== "combobox" || !isVisibleElement(input)) return;
  const inputRow = input.closest(".input-row");
  const labels = inputRow?.querySelectorAll(".input-row__label");
  if (labels?.length !== 1 || normalizeText(labels[0].textContent?.replace(/\*/g, "") || "") !== "province") return;
  const addressForm = input.closest("address-form-v2");
  const addressFieldset = addressForm?.closest("fieldset.address-form__group");
  const legendHeading = addressFieldset?.querySelector(":scope > legend h2, :scope > legend h3");
  if (!addressForm || !addressFieldset || !isVisibleElement(addressForm) || !isVisibleElement(addressFieldset) || normalizeText(legendHeading?.textContent || "") !== "address" || Array.from(addressFieldset.querySelectorAll("address-form-v2")).filter(isVisibleElement).length !== 1) return;
  const countryInputs = Array.from(addressForm.querySelectorAll('input[name="country"]')).filter(isVisibleElement);
  const provinceInputs = Array.from(addressForm.querySelectorAll('input[name="region3"]')).filter(isVisibleElement);
  if (countryInputs.length === 1 && provinceInputs.length === 1 && provinceInputs[0] === input && normalizeText(countryInputs[0].value) === "canada" && countryInputs[0].getAttribute("aria-invalid") !== "true" && countryInputs[0].getAttribute("aria-expanded") !== "true" && countryInputs[0].checkValidity()) return {
    owner: addressForm,
    country: countryInputs[0]
  };
}
export async function fillOracleCanadianProvince(input, answer, driver) {
  const fieldContext = getProvinceFieldContext(input);
  if (!fieldContext) return;
  const provinceCode = getOracleCanadianProvinceCode(answer);
  if (!provinceCode) return false;
  const {
    owner: addressForm,
    country: countryInput
  } = fieldContext;
  const initialParent = input.parentElement;
  const initialForm = input.form;
  const inputId = input.id;
  const countryParent = countryInput.parentElement;
  const countryId = countryInput.id;
  const isFieldStable = () => {
    const currentContext = getProvinceFieldContext(input);
    return currentContext?.owner === addressForm && currentContext.country === countryInput && input.parentElement === initialParent && input.form === initialForm && input.id === inputId && countryInput.parentElement === countryParent && countryInput.id === countryId && !input.disabled && !input.readOnly && !input.matches(":disabled") && !input.closest('[aria-disabled="true"]') && !!inputId && Array.from(input.ownerDocument.querySelectorAll("input")).filter(candidateInput => candidateInput.id === inputId).length === 1;
  };
  const findToggleButton = () => {
    const toggleButtons = Array.from(input.ownerDocument.querySelectorAll("button")).filter(button => button.id === `${inputId}-toggle-button`);
    return toggleButtons.length === 1 && addressForm.contains(toggleButtons[0]) && isVisibleElement(toggleButtons[0]) ? toggleButtons[0] : null;
  };
  const findListbox = () => {
    if (!isFieldStable()) return null;
    const toggleButton = findToggleButton();
    const listboxId = input.getAttribute("aria-controls")?.trim();
    const buttonControlsId = toggleButton?.getAttribute("aria-controls")?.trim();
    if (!toggleButton || !listboxId || buttonControlsId && buttonControlsId !== listboxId) return null;
    const listboxes = Array.from(input.ownerDocument.querySelectorAll("[id]")).filter(element => element.id === listboxId);
    return listboxes.length === 1 && isVisibleElement(listboxes[0]) ? listboxes[0] : null;
  };
  const isProvinceCommitted = () => {
    const toggleButton = findToggleButton();
    const listboxId = input.getAttribute("aria-controls")?.trim();
    return isFieldStable() && !!toggleButton && !!listboxId && (!toggleButton.getAttribute("aria-controls") || toggleButton.getAttribute("aria-controls") === listboxId) && getOracleCanadianProvinceCode(input.value) === provinceCode && input.getAttribute("aria-invalid") !== "true" && input.checkValidity() && !input.closest('.input-row--invalid, [aria-invalid="true"]') && input.getAttribute("aria-expanded") === "false" && toggleButton.getAttribute("aria-expanded") !== "true" && !Array.from(input.ownerDocument.querySelectorAll("[id]")).some(element => element.id === listboxId && isVisibleElement(element));
  };
  checkpoint();
  if (!isFieldStable() || (await driver.open(input), checkpoint(), !isFieldStable() || !findToggleButton())) return false;
  driver.search(input, provinceCode);
  const searchDeadline = Date.now() + 4000;
  while (Date.now() < searchDeadline && (checkpoint(), isFieldStable())) {
    const listbox = findListbox();
    if (listbox && listbox.getAttribute("aria-busy") !== "true") {
      const optionElements = Array.from(listbox.querySelectorAll('[role="gridcell"], [role="option"]')).filter(optionElement => isVisibleElement(optionElement) && !optionElement.closest('[aria-disabled="true"], [disabled]') && !optionElement.matches(":disabled") && !optionElement.parentElement?.closest('[role="gridcell"], [role="option"]'));
      const optionIndex = findOracleCanadianProvinceOption(provinceCode, optionElements.map(optionElement => optionElement.textContent || ""));
      if (optionIndex >= 0) {
        let committedSince;
        if (!isFieldStable() || findListbox() !== listbox || !listbox.contains(optionElements[optionIndex])) return false;
        await driver.activate(optionElements[optionIndex]);
        checkpoint();
        const commitDeadline = Date.now() + 2000;
        while (Date.now() < commitDeadline && (checkpoint(), isFieldStable())) {
          if (isProvinceCommitted()) {
            committedSince ??= Date.now();
            if (Date.now() - committedSince >= 300) return true;
          } else committedSince = undefined;
          await driver.wait(50);
        }
        break;
      }
    }
    await driver.wait(50);
  }
  return false;
}
