import { FIELD_TYPE } from "../../constants/core-enums";
import { LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { normalizeComeetLabelText, isComeetRequiredField } from "./answer";
import { parseComeetPhoneCountryOption, formatComeetPhoneCountryOption } from "./phone-country-code";
export const COMEET_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = LOCAL_PHONE_DESCRIPTION;
function getComeetIframeDocuments() {
  const documents = [];
  const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Job Application form"]');
  if (!iframe) return documents;
  try {
    const iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
    if (iframeDocument) documents.push(iframeDocument);
  } catch (error) {}
  return documents;
}
function findApplyForm(doc) {
  let applyForm = doc.querySelector("form#applyForm");
  return applyForm || (applyForm = doc.querySelector('form[name="applyForm"]'));
}
export function isRunningInIframe() {
  return window.top !== window.self;
}
export function isRunningInComeetIframe() {
  const href = window.location.href;
  if (href === "about:blank" || href.startsWith("about:")) return false;
  const hasApplyForm = !!findApplyForm(document);
  if (hasApplyForm) return true;
  if (!isRunningInIframe()) return false;
  const isComeetApplyUrl = (href.includes("comeet.co") || href.includes("comeet.com")) && href.includes("/apply");
  return isComeetApplyUrl;
}
export function hasCrossOriginComeetIframe() {
  if (isRunningInIframe()) return false;
  const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Job Application form"]');
  if (!iframe) return false;
  try {
    const iframeDocument = iframe.contentDocument;
    if (!iframeDocument) return true;
  } catch (error) {
    return true;
  }
  return false;
}
export async function extractRules() {
  const rules = [];
  if (isRunningInComeetIframe()) {
    const applyForm = findApplyForm(document);
    if (applyForm) {
      const formRules = await extractFormRules(applyForm, document);
      rules.push(...formRules);
    }
    return rules;
  }
}
async function extractFormRules(form, doc) {
  const rules = [];
  const seenGroupKeys = new Set();
  const fields = form.querySelectorAll("input, select, textarea");
  for (const fieldNode of fields) {
    const field = fieldNode;
    if (field.type === "radio" || field.type === "checkbox") {
      const fieldset = field.closest("fieldset");
      if (fieldset) {
        const legend = fieldset.querySelector("legend.question-title");
        if (legend) {
          const legendText = legend.textContent?.trim() || "";
          if (legendText && seenGroupKeys.has(legendText)) continue;
          if (legendText) seenGroupKeys.add(legendText);
        }
      } else {
        if (field.name && seenGroupKeys.has(field.name)) continue;
        if (field.name) seenGroupKeys.add(field.name);
      }
    }
    const rule = await extractFieldRule(field, doc);
    if (rule) {
      rules.push(rule);
      const countryCodeRule = buildPhoneCountryCodeRule(rule, field);
      if (countryCodeRule) rules.push(countryCodeRule);
    }
  }
  const dropdowns = form.querySelectorAll("div.dropdown");
  for (const dropdownNode of dropdowns) {
    const dropdown = dropdownNode;
    const dropdownFieldset = dropdown.closest("fieldset");
    let dropdownKey = "";
    if (dropdownFieldset) {
      const dropdownLegend = dropdownFieldset.querySelector("legend.question-title");
      if (dropdownLegend) {
        const dropdownLegendText = dropdownLegend.textContent?.trim() || "";
        dropdownKey = "dropdown:" + dropdownLegendText;
        if (seenGroupKeys.has(dropdownKey)) continue;
        if (dropdownKey) seenGroupKeys.add(dropdownKey);
      }
    }
    const dropdownRule = await extractDropdownRule(dropdown, doc);
    if (dropdownRule) rules.push(dropdownRule);
  }
  return rules;
}
function buildPhoneCountryCodeRule(phoneRule, phoneInput) {
  if (phoneRule.label.trim().toLowerCase() !== "phone") return null;
  const itiContainer = phoneInput.closest(".iti");
  const selectedCountryButton = itiContainer?.querySelector("button.iti__selected-country");
  if (!itiContainer || !selectedCountryButton) return null;
  const countryOptions = Array.from(itiContainer.querySelectorAll("li.iti__country")).map(parseComeetPhoneCountryOption).map(formatComeetPhoneCountryOption).filter(Boolean);
  return {
    label: "Phone Country Code",
    type: FIELD_TYPE.SELECT,
    required: phoneRule.required,
    options: countryOptions,
    $input: phoneInput
  };
}
async function extractDropdownRule(dropdown, doc = document) {
  const fieldset = dropdown.closest("fieldset");
  if (!fieldset) return null;
  const legend = fieldset.querySelector("legend.question-title");
  if (!legend) return null;
  const label = normalizeComeetLabelText(legend.textContent);
  if (!label) return null;
  const type = FIELD_TYPE.SELECT;
  const required = isComeetRequiredField(dropdown, legend);
  const options = [];
  const menu = dropdown.querySelector("ul.dropdown-menu");
  if (menu) {
    const optionTitles = menu.querySelectorAll("li .option-title");
    for (const optionTitle of optionTitles) {
      const optionText = optionTitle.textContent?.trim();
      if (optionText) options.push(optionText);
    }
  }
  const toggle = dropdown.querySelector("a.dropdown-toggle");
  return toggle ? {
    label,
    type,
    required,
    options,
    $input: toggle
  } : null;
}
function getPhoneDescription(element) {
  if (element.tagName !== "INPUT") return;
  const input = element;
  const isPhoneInput = input.type === "tel" || input.classList.contains("iti__tel-input");
  if (!isPhoneInput) return;
  const selectedCountryButton = input.closest(".iti")?.querySelector("button.iti__selected-country");
  return selectedCountryButton ? COMEET_PHONE_WITH_COUNTRY_CODE_DESCRIPTION : undefined;
}
async function extractFieldRule(element, doc = document) {
  let type;
  const labelElement = findFieldLabel(element, doc);
  if (!labelElement) return null;
  const label = normalizeComeetLabelText(labelElement.textContent);
  let input = null;
  if (element.tagName === "INPUT") {
    const inputElement = element;
    if (inputElement.type === "file") return null;
    type = inputElement.type === "checkbox" ? FIELD_TYPE.CHECKBOX : inputElement.type === "radio" ? FIELD_TYPE.RADIOGROUP : FIELD_TYPE.TEXT;
    input = inputElement;
  } else if (element.tagName === "SELECT") {
    type = FIELD_TYPE.SELECT;
    input = element;
  } else {
    if (element.tagName !== "TEXTAREA") return null;
    type = FIELD_TYPE.TEXT;
    input = element;
  }
  const required = isComeetRequiredField(element, labelElement);
  let options = [];
  if (type === FIELD_TYPE.SELECT) options = await getSelectOptions(input);
  if (type === FIELD_TYPE.RADIOGROUP) options = getRadioOptions(element, doc);
  if (type === FIELD_TYPE.CHECKBOX) {
    const fieldset = element.closest("fieldset");
    if (fieldset) options = getCheckboxOptions(element, fieldset, doc);
  }
  const description = getPhoneDescription(element);
  return {
    label,
    type,
    required,
    options,
    ...(description ? {
      description
    } : {}),
    $input: input
  };
}
function findFieldLabel(element, doc = document) {
  const input = element;
  if (input.type === "radio" || input.type === "checkbox") {
    const groupFieldset = element.closest("fieldset");
    if (groupFieldset) {
      const groupLegend = groupFieldset.querySelector("legend.question-title");
      if (groupLegend) return groupLegend;
    }
  }
  const elementId = element.id;
  if (elementId) {
    const escapedId = CSS.escape(elementId);
    const labelForId = doc.querySelector(`label[for="${escapedId}"]`);
    if (labelForId) return labelForId;
  }
  const fieldset = element.closest("fieldset");
  if (fieldset) {
    const legend = fieldset.querySelector("legend.question-title");
    if (legend) return legend;
  }
  const container = element.closest("div, fieldset, form");
  if (container) {
    const containerLabel = container.querySelector("label");
    if (containerLabel) return containerLabel;
  }
  let sibling = element.previousElementSibling;
  while (sibling) {
    if (sibling.tagName === "LABEL") return sibling;
    sibling = sibling.previousElementSibling;
  }
  return null;
}
async function getSelectOptions(select) {
  const options = [];
  if (select.tagName === "SELECT") Array.from(select.options).forEach(option => {
    if (option.value && option.value !== "") options.push(option.textContent?.trim() || option.value);
  });
  return options;
}
function getCheckboxOptions(_checkbox, fieldset, doc = document) {
  const options = [];
  const checkboxes = fieldset.querySelectorAll('input[type="checkbox"]');
  for (const checkbox of checkboxes) if (checkbox.id) {
    const escapedId = CSS.escape(checkbox.id);
    const label = doc.querySelector(`label[for="${escapedId}"]`);
    if (label) {
      const optionTitle = label.querySelector(".option-title");
      if (optionTitle) {
        const titleText = optionTitle.textContent?.trim();
        if (titleText) {
          options.push(titleText);
          continue;
        }
      }
      const labelText = label.textContent?.trim();
      if (labelText) {
        options.push(labelText);
        continue;
      }
    }
  }
  return options;
}
function getRadioOptions(radioInput, doc = document) {
  const options = [];
  const groupName = radioInput.name;
  if (!groupName) return options;
  const radios = doc.querySelectorAll<HTMLInputElement>(`input[type="radio"][name=${CSS.escape(groupName)}]`);
  for (const radio of radios) {
    if (radio.id) {
      const escapedId = CSS.escape(radio.id);
      const label = doc.querySelector(`label[for="${escapedId}"]`);
      if (label) {
        const optionTitle = label.querySelector(".option-title");
        if (optionTitle) {
          const titleText = optionTitle.textContent?.trim();
          if (titleText) {
            options.push(titleText);
            continue;
          }
        }
        const labelText = label.textContent?.trim();
        if (labelText) {
          options.push(labelText);
          continue;
        }
      }
    }
    if (radio.value && radio.value !== "[object Object]") {
      options.push(radio.value);
      continue;
    }
    const nextSibling = radio.nextElementSibling;
    if (nextSibling && nextSibling.tagName === "LABEL") {
      const siblingOptionTitle = nextSibling.querySelector(".option-title");
      if (siblingOptionTitle) {
        const siblingTitleText = siblingOptionTitle.textContent?.trim();
        if (siblingTitleText) {
          options.push(siblingTitleText);
          continue;
        }
      }
      const siblingLabelText = nextSibling.textContent?.trim();
      if (siblingLabelText) options.push(siblingLabelText);
    }
  }
  return options;
}
export async function getFormSnapshot(_doc) {
  const snapshot = {};
  const documents = [document];
  const iframeDocuments = getComeetIframeDocuments();
  for (const doc of (documents.push(...iframeDocuments), documents)) {
    const fields = doc.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea");
    for (const field of fields) {
      const labelElement = findFieldLabel(field, doc);
      if (!labelElement) continue;
      const label = labelElement.textContent?.trim() || "";
      let value = "";
      if (field.tagName === "INPUT") {
        const input = field as HTMLInputElement;
        if (input.type === "checkbox") value = input.checked ? "Yes" : "No";else if (input.type === "radio") {
          const checkedRadio = doc.querySelector<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(input.name)}"]:checked`);
          if (checkedRadio) {
            let radioValue = checkedRadio.value;
            if ((!radioValue || radioValue === "[object Object]" || radioValue === "on") && checkedRadio.id) {
              const radioLabel = doc.querySelector(`label[for="${CSS.escape(checkedRadio.id)}"]`);
              if (radioLabel) {
                const optionTitle = radioLabel.querySelector(".option-title");
                radioValue = optionTitle?.textContent?.trim() || radioLabel.textContent?.trim() || "";
              }
            }
            value = radioValue || "";
          }
        } else value = input.value || "";
      } else if (field.tagName === "SELECT") {
        const select = field as HTMLSelectElement;
        if (select.selectedIndex >= 0 && select.selectedIndex < select.options.length) {
          const selectedOption = select.options[select.selectedIndex];
          value = selectedOption.textContent?.trim() || selectedOption.value || "";
        }
      } else if (field.tagName === "TEXTAREA") value = field.value || "";
      if (!snapshot[label] || value) snapshot[label] = value;
    }
  }
  return snapshot;
}
export function getEduAndEmploymentSnapshot() {
  const education = getEducationSnapshot();
  const employment = getEmploymentSnapshot();
  const snapshot: Record<string, any> = {};
  if (education && education.length > 0) snapshot.education = education;
  if (employment && employment.length > 0) snapshot.employment = employment;
  return snapshot;
}
function getEducationSnapshot() {
  const educationEntries = [];
  try {
    const doc = document;
    const matchedElements = [...Array.from(doc.querySelectorAll('[id*="education"], [class*="education"], [name*="education"]')), ...Array.from(doc.querySelectorAll('[id*="school"], [class*="school"], [name*="school"]')), ...Array.from(doc.querySelectorAll('[id*="degree"], [class*="degree"], [name*="degree"]'))];
    const uniqueElements = Array.from(new Set(matchedElements));
    const containers = new Set();
    uniqueElements.forEach(element => {
      let ancestor = element;
      while (ancestor && ancestor !== doc.body) {
        const fields = ancestor.querySelectorAll("input, select, textarea");
        if (fields.length >= 2) {
          containers.add(ancestor);
          break;
        }
        ancestor = ancestor.parentElement;
      }
    });
    const sectionContainers = [];
    containers.forEach(container => {
      let isNested = false;
      containers.forEach(otherContainer => {
        if (container !== otherContainer && otherContainer.contains(container)) isNested = true;
      });
      if (!isNested) {
        let hasNestedContainer = false;
        containers.forEach(otherContainer => {
          if (container !== otherContainer && container.contains(otherContainer)) hasNestedContainer = true;
        });
        if (!hasNestedContainer) sectionContainers.push(container);
      }
    });
    sectionContainers.forEach(sectionContainer => {
      const entry = {};
      const fields = sectionContainer.querySelectorAll("input, select, textarea");
      fields.forEach(fieldNode => {
        const field = fieldNode;
        if (field.type === "hidden" || field.type === "button" || field.type === "submit") return;
        const fieldId = field.id || field.name;
        let label = "";
        if (fieldId) {
          const labelElement = sectionContainer.querySelector(`label[for="${fieldId}"]`);
          label = labelElement?.textContent?.trim() || "";
        }
        if (!label) label = field.getAttribute("placeholder") || field.getAttribute("aria-label") || field.name || fieldId || "";
        label = label.replace(/[*:\uff1a]/g, "").trim(); // \uff1a = full-width :
        let value = "";
        if (field.tagName === "SELECT") {
          const select = field;
          if (select.selectedIndex >= 0 && select.selectedIndex < select.options.length) {
            const selectedOption = select.options[select.selectedIndex];
            value = (selectedOption.textContent?.trim() || selectedOption.value || "").toString();
          }
        } else {
          field.tagName;
          value = field.value || "";
        }
        if (label && value) entry[label] = value;
      });
      if (Object.keys(entry).length > 0) educationEntries.push(entry);
    });
  } catch (error) {}
  return educationEntries;
}
function getEmploymentSnapshot() {
  const employmentEntries = [];
  try {
    const doc = document;
    const matchedElements = [...Array.from(doc.querySelectorAll('[id*="employment"], [class*="employment"], [name*="employment"]')), ...Array.from(doc.querySelectorAll('[id*="employer"], [class*="employer"], [name*="employer"]')), ...Array.from(doc.querySelectorAll('[id*="job"], [class*="job"], [name*="job"]'))];
    const uniqueElements = Array.from(new Set(matchedElements));
    const containers = new Set();
    uniqueElements.forEach(element => {
      let ancestor = element;
      while (ancestor && ancestor !== doc.body) {
        const fields = ancestor.querySelectorAll("input, select, textarea");
        if (fields.length >= 2) {
          containers.add(ancestor);
          break;
        }
        ancestor = ancestor.parentElement;
      }
    });
    const sectionContainers = [];
    containers.forEach(container => {
      let isNested = false;
      containers.forEach(otherContainer => {
        if (container !== otherContainer && otherContainer.contains(container)) isNested = true;
      });
      if (!isNested) {
        let hasNestedContainer = false;
        containers.forEach(otherContainer => {
          if (container !== otherContainer && container.contains(otherContainer)) hasNestedContainer = true;
        });
        if (!hasNestedContainer) sectionContainers.push(container);
      }
    });
    sectionContainers.forEach(sectionContainer => {
      const entry = {};
      const fields = sectionContainer.querySelectorAll("input, select, textarea");
      fields.forEach(fieldNode => {
        const field = fieldNode;
        if (field.type === "hidden" || field.type === "button" || field.type === "submit") return;
        const fieldId = field.id || field.name;
        let label = "";
        if (fieldId) {
          const labelElement = sectionContainer.querySelector(`label[for="${fieldId}"]`);
          label = labelElement?.textContent?.trim() || "";
        }
        if (!label) label = field.getAttribute("placeholder") || field.getAttribute("aria-label") || field.name || fieldId || "";
        label = label.replace(/[*:\uff1a]/g, "").trim(); // \uff1a = full-width :
        let value = "";
        if (field.tagName === "SELECT") {
          const select = field;
          if (select.selectedIndex >= 0 && select.selectedIndex < select.options.length) {
            const selectedOption = select.options[select.selectedIndex];
            value = (selectedOption.textContent?.trim() || selectedOption.value || "").toString();
          }
        } else {
          field.tagName;
          value = field.value || "";
        }
        if (label && value) entry[label] = value;
      });
      if (Object.keys(entry).length > 0) employmentEntries.push(entry);
    });
  } catch (error) {}
  return employmentEntries;
}
