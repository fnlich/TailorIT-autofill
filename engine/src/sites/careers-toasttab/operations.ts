import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { fillSelectField, uploadFiles } from "../../fill/methods/dom";
export { fillCheckBoxesField } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import { findCountryCodeForAnswer } from "./answer";
async function fillSelectField2(rule, value) {
  const values = Array.isArray(value) ? value : [value];
  const answers = values.map(item => String(item ?? "")).filter(Boolean);
  if (answers.length === 0) return false;
  if (rule.label === "Phone Country Code") return await fillPhoneCountryCodeField(rule, answers[0]);
  const selectElement = rule.$input;
  return !!selectElement && selectElement.tagName === "SELECT" && fillSelectField(selectElement, answers);
}
export async function fillPhoneField(phoneInput, phoneNumber) {
  if (!phoneInput || typeof phoneNumber !== "string" || !phoneNumber) return false;
  const isInputUsable = () => phoneInput.isConnected && !phoneInput.matches(":disabled") && !phoneInput.readOnly && phoneInput.getAttribute("aria-disabled") !== "true" && !phoneInput.closest("[inert]");
  if (!isInputUsable()) return false;
  const probeInput = phoneInput.cloneNode();
  probeInput.value = phoneNumber;
  if (probeInput.value !== phoneNumber || !probeInput.validity.valid || probeInput.maxLength >= 0 && phoneNumber.length > probeInput.maxLength) return false;
  const originalForm = phoneInput.form;
  const originalName = phoneInput.name;
  phoneInput.focus();
  if (!isInputUsable() || phoneInput.form !== originalForm || phoneInput.name !== originalName) return false;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(phoneInput, phoneNumber);else phoneInput.value = phoneNumber;
  phoneInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  phoneInput.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(100);
  phoneInput.blur();
  await delay(100);
  return isInputUsable() && phoneInput.form === originalForm && phoneInput.name === originalName && phoneInput.value === phoneNumber && phoneInput.validity.valid && phoneInput.getAttribute("aria-invalid") !== "true";
}
async function fillPhoneCountryCodeField(rule, answer) {
  const selectedCountryButton = rule.$input;
  const itiContainer = selectedCountryButton?.closest(".iti");
  const isButtonUsable = () => selectedCountryButton?.isConnected && !selectedCountryButton.matches(":disabled") && selectedCountryButton.getAttribute("aria-disabled") !== "true" && !selectedCountryButton.closest("[inert]");
  if (!itiContainer || !isButtonUsable()) return false;
  const countryItems = Array.from(itiContainer.querySelectorAll("li.iti__country"));
  const countryOptions = countryItems.map(countryItem => {
    const countryName = countryItem.querySelector(".iti__country-name")?.textContent?.replace(/\s*\(\+\d+\)\s*$/, "").trim() || "";
    const dialCodeText = countryItem.querySelector(".iti__dial-code")?.textContent || countryItem.getAttribute("data-dial-code") || "";
    const dialCode = `+${dialCodeText.replace(/\D/g, "")}`;
    return {
      label: `${countryName} ${dialCode}`.trim(),
      countryCode: countryItem.getAttribute("data-country-code") || "",
      dialCode
    };
  });
  const targetCountryCode = findCountryCodeForAnswer(answer, countryOptions);
  if (!targetCountryCode) return false;
  const isTargetCountrySelected = () => {
    const flagElement = selectedCountryButton.querySelector(".iti__flag");
    const expectedCountryName = countryOptions.find(option => option.countryCode === targetCountryCode)?.label.replace(/\s*\+\d+\s*$/, "").trim().toLowerCase();
    const selectedTitle = selectedCountryButton.getAttribute("title")?.replace(/\s*:\s*\+\d+\s*$/, "").trim().toLowerCase();
    return isButtonUsable() && !!flagElement?.classList.contains(`iti__${targetCountryCode}`) && (!selectedTitle || selectedTitle === expectedCountryName);
  };
  if (isTargetCountrySelected()) return true;
  simulateClick(selectedCountryButton);
  await delay(300);
  let dropdownContent = itiContainer.querySelector(".iti__dropdown-content");
  let attempts = 0;
  while ((!dropdownContent || dropdownContent.classList.contains("iti__hide")) && attempts < 15) {
    await delay(100);
    dropdownContent = itiContainer.querySelector(".iti__dropdown-content");
    attempts++;
  }
  if (!dropdownContent || dropdownContent.classList.contains("iti__hide")) return false;
  const countryList = dropdownContent.querySelector("ul.iti__country-list");
  if (!countryList) {
    simulateClick(selectedCountryButton);
    return false;
  }
  const targetCountryItem = countryList.querySelector(`li.iti__country[data-country-code="${targetCountryCode}"]`);
  return targetCountryItem ? !(!isButtonUsable() || targetCountryItem.getAttribute("aria-disabled") === "true" || targetCountryItem.closest("[inert]")) && (targetCountryItem.scrollIntoView({
    block: "center"
  }), await delay(100), simulateClick(targetCountryItem), await delay(200), isTargetCountrySelected()) : (simulateClick(selectedCountryButton), false);
}
function simulateClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = document.querySelector('.form-template-field-job-questions input[type="file"], form input[type="file"]');
  if (!resumeInput) {
    console.warn("[CareersToasttab] No resume input found");
    return;
  }
  await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
export async function removeResume() {
  const removeButton = document.querySelector<HTMLButtonElement>('button[aria-label="Delete"], button[aria-label="Remove"], button[aria-label="Remove file"], [class*="remove-file"], [class*="delete-file"]');
  if (removeButton) {
    removeButton.click();
    await delay(500);
  }
}
export async function preFillForm() {
  const applyNowLink = document.querySelector<HTMLAnchorElement>('a.button[href="#applynow"], a[href="#applynow"]');
  if (applyNowLink) {
    applyNowLink.click();
    await delay(800);
  }
}
export { fillSelectField2 as fillSelectField };
