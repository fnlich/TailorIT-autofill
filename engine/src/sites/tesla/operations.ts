import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { findPhoneCountryOption } from "../../core/phone-country-code/index";
import { useUrlStore } from "../../store/url";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { fillTeslaDateField } from "./date";
import { resolveTeslaPhoneCountrySource, resolveTeslaPhoneValue, parseTeslaPhoneCountryOption } from "./phone-value";
import { isTeslaActiveFormControl, getFormSnapshot } from "./rules";
import { EEO_DISCLOSURE_LABEL, EEO_DISCLOSURE_PANEL_PHRASES, MAX_WAIT_ATTEMPTS } from "../../constants/sites/tesla";
export async function fillInputTextField(rule, value, country, phoneCountryCodeAnswer) {
  const labelText = rule.$label.textContent?.trim() || "";
  const input = rule.$input;
  const isDateInput = input.className.includes("tds-form-input-date");
  if (isDateInput) return fillTeslaDateField(rule, value);
  const isPhoneField = labelText.toLowerCase().includes("phone") || input.type === "tel";
  if (isPhoneField) {
    const phoneCountrySource = resolveTeslaPhoneCountrySource(value, phoneCountryCodeAnswer, country);
    const phoneValue = resolveTeslaPhoneValue(value, phoneCountrySource);
    try {
      const areaCodeContainer = input.previousElementSibling;
      if (!areaCodeContainer) {
        console.warn("[fillInputTextField] Previous element not found, falling back to regular input");
        return setTextInputValue(input, phoneValue || value, true);
      }
      const areaCodeButton = areaCodeContainer.querySelector('button[type="button"]');
      const listbox = areaCodeContainer.querySelector('ul[role="listbox"]');
      if (!areaCodeButton) {
        console.warn("[fillInputTextField] Area code button not found, falling back to regular input");
        return setTextInputValue(input, phoneValue || value, true);
      }
      areaCodeButton.click();
      await delay(300);
      if (listbox) {
        let waitAttempts = 0;
        while (listbox.style.display === "none" && waitAttempts < MAX_WAIT_ATTEMPTS) {
          await delay(100);
          waitAttempts++;
        }
      }
      if (!listbox) {
        console.warn("[fillInputTextField] Listbox not found");
        return setTextInputValue(input, phoneValue || value, true);
      }
      {
        const optionItems = listbox.querySelectorAll("li");
        const countryOptions = Array.from(optionItems).map(parseTeslaPhoneCountryOption);
        const matchedOption = findPhoneCountryOption(phoneCountrySource, countryOptions);
        const isCountrySelected = !!matchedOption?.element;
        if (matchedOption?.element) {
          matchedOption.element.click();
          await delay(200);
        }
        if (!isCountrySelected) {
          console.warn(`[fillInputTextField] Phone country "${phoneCountrySource}" not found in dropdown, falling back to regular input`);
          areaCodeButton.click();
          await delay(200);
          return setTextInputValue(input, phoneValue || value, true);
        }
      }
      input.focus();
      await delay(100);
      input.value = phoneValue;
      input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      input.blur();
      await delay(100);
      return;
    } catch (error) {
      console.error("[fillInputTextField] Error filling phone number:", error);
      return setTextInputValue(input, phoneValue || value, true);
    }
  }
  return setTextInputValue(input, value);
}
async function setTextInputValue(input, value, compareDigitsOnly = false) {
  const isEditable = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!value || !isEditable() || (input.focus(), await delay(100), !isEditable()) || (input.value = "", input.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), !isEditable())) return false;
  input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
  await delay(100);
  const isValueApplied = compareDigitsOnly ? input.value.replace(/\D/g, "") === value.replace(/\D/g, "") : input.value === value;
  return !!isEditable() && !!isValueApplied;
}
function isEeoDisclosureRule(rule) {
  const labelText = `${rule.label || ""} ${rule.$label?.textContent || ""}`.toLowerCase();
  return labelText.includes(EEO_DISCLOSURE_LABEL);
}
function normalizeText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}
function getCheckboxLabelText(checkbox) {
  return normalizeText(checkbox.nextSibling?.textContent || checkbox.nextElementSibling?.textContent || checkbox.value);
}
function findEeoDisclosurePanel() {
  const scrollContainers = Array.from(document.querySelectorAll("form div, form section, form article, main div, main section, main article"));
  return scrollContainers.find(container => {
    if (container.scrollHeight <= container.clientHeight) return false;
    const containerText = container.textContent?.trim().toLowerCase() || "";
    return EEO_DISCLOSURE_PANEL_PHRASES.every(phrase => containerText.includes(phrase));
  }) || null;
}
export async function scrollTeslaEeoDisclosurePanel() {
  const disclosurePanel = findEeoDisclosurePanel();
  if (!disclosurePanel) return false;
  const scrollBottom = disclosurePanel.scrollHeight;
  if (typeof disclosurePanel.scrollTo === "function") disclosurePanel.scrollTo({
    top: scrollBottom,
    behavior: "auto"
  });
  disclosurePanel.scrollTop = scrollBottom;
  disclosurePanel.dispatchEvent(new Event("scroll", {
    bubbles: true
  }));
  await delay(1000);
  return true;
}
export async function fillSelectField(rule, values) {
  const select = rule.$input;
  if (select.tagName === "SELECT") {
    const targetValue = Array.isArray(values) ? values[0] : values;
    for (let i = 0; i < select.options.length; i++) {
      const option = select.options[i];
      const optionText = option.textContent?.trim() || option.value;
      if (optionText === targetValue || option.value === targetValue) {
        select.selectedIndex = i;
        select.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        await delay(100);
        return;
      }
    }
  }
}
export async function fillCheckboxField(rule, values) {
  if (isEeoDisclosureRule(rule)) {
    await scrollTeslaEeoDisclosurePanel();
    return false;
  }
  const answers = Array.isArray(values) ? values : [values];
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !answers.length || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled"))) return false;
  const checkboxesToCheck = new Set();
  if (checkboxes.length === 1 && answers.length === 1 && (typeof answers[0] === "boolean" || /^(yes|no)$/i.test(String(answers[0])))) {
    if (answers[0] === true || /^yes$/i.test(String(answers[0]))) checkboxesToCheck.add(checkboxes[0]);
  } else for (const answer of answers) {
    if (typeof answer !== "string" || !answer.trim()) return false;
    const normalizedAnswer = normalizeText(answer);
    const matchingCheckboxes = checkboxes.filter(candidate => normalizedAnswer === getCheckboxLabelText(candidate) || normalizedAnswer === normalizeText(candidate.value));
    if (matchingCheckboxes.length !== 1) return false;
    checkboxesToCheck.add(matchingCheckboxes[0]);
  }
  let allApplied = true;
  for (const checkboxItem of checkboxes) {
    const checkboxInput = checkboxItem;
    const shouldBeChecked = checkboxesToCheck.has(checkboxInput);
    if (checkboxInput.checked !== shouldBeChecked) {
      checkboxInput.click();
      await delay(100);
      allApplied = allApplied && checkboxInput.checked === shouldBeChecked;
    }
  }
  return allApplied && checkboxes.every(finalCheckbox => finalCheckbox.isConnected && !finalCheckbox.disabled && !finalCheckbox.matches(":disabled") && finalCheckbox.checked === checkboxesToCheck.has(finalCheckbox));
}
export async function fillRadioGroupFiled(rule, values) {
  const targetValue = Array.isArray(values) ? values[0] : values;
  const radioParent = rule.$radioParent;
  const radios = radioParent ? Array.from(radioParent.querySelectorAll("input[type=radio]")).filter(isTeslaActiveFormControl) : [];
  for (const radio of radios) {
    const radioValue = radio.value || radio.getAttribute("value");
    const radioLabel = radio.nextElementSibling?.querySelector("label");
    const radioLabelText = radioLabel?.textContent?.trim() || radio.nextElementSibling?.textContent?.trim() || "";
    if (radioValue === targetValue || radioLabelText === targetValue || radio.id === targetValue) {
      radio.click();
      await delay(100);
      return;
    }
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = null;
  if (resumeInput = document.querySelector('input[type="file"][name="personal.resume"]')) try {
    const dataTransfer = await fetchPdfAsBlob(resumeInfo);
    if (resumeInput?.files) {
      resumeInput.files = dataTransfer.files;
      resumeInput.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
      const fileName = dataTransfer.files[0]?.name || "resume.pdf";
      const isUploadVerified = await getTargetOrTimeout(() => {
        const fileListLabel = document.querySelector(".tds-form-label-files");
        if (fileListLabel) {
          const fileItems = Array.from(fileListLabel.querySelectorAll("li"));
          for (const fileItem of fileItems) {
            const fileNameSpan = fileItem.querySelector("span");
            if (fileNameSpan) {
              const displayedName = fileNameSpan.textContent?.trim() || "";
              const baseFileName = fileName.replace(/\.[^/.]+$/, "");
              if (displayedName.includes(baseFileName)) return true;
            }
          }
        }
        return false;
      }, () => false, 100);
      if (isUploadVerified) await delay(200);else console.warn(`[uploadResume] ⚠\ufe0f File upload verification failed (waited 10s), but continuing...`);
      updateFieldRequiredStatus({
        label: "Resume/CV",
        required: false
      });
      updateFilledProgress("Resume/CV");
    }
  } catch (error) {
    console.error("[uploadResume] Error uploading resume:", error);
  } else console.warn(`[uploadResume] ⚠\ufe0f No resume input found`);
}
export async function preFillForm() {
  await delay(500);
}
export function submitHandler(autofillSnapshot, fields) {
  const submitSnapshot = getFormSnapshot();
  sendAutofillAnswerPairEvent({
    ...(fields ? {
      fields
    } : {}),
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot,
    submitSnapshot,
    source: "tesla"
  });
}
