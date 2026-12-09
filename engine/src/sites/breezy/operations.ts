import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { findExactChoice } from "../../fill/methods/choice-match";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getFirstOrderedNode, getOrderedNodes } from "../../core/xpath";
import { useUrlStore } from "../../store/url";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { hardCodeConfig, HARDCODE_KEY } from "./rules";
import { rememberBreezySubmissionUrl } from "./submission-attribution";
export const stabilizeBreezyAngularLocation = ({
  currentTabUrl,
  currentUrl = window.location.href,
  history: historyApi = window.history,
  setCurrentTabUrl
}: Record<string, any> = {}) => {
  let parsedUrl;
  try {
    parsedUrl = new URL(currentUrl);
  } catch {
    return null;
  }
  if (!parsedUrl.searchParams.has("ti_id")) return null;
  const preservedAutofillUrl = currentTabUrl || useUrlStore.getState().currentTabUrl || currentUrl;
  parsedUrl.searchParams.delete("ti_id");
  const visibleUrl = parsedUrl.toString();
  return visibleUrl === currentUrl ? null : (typeof document !== "undefined" && rememberBreezySubmissionUrl(document, currentUrl), historyApi.replaceState(historyApi.state, "", visibleUrl), (setCurrentTabUrl || useUrlStore.getState().setCurrentTabUrl)(preservedAutofillUrl), {
    visibleUrl,
    preservedAutofillUrl
  });
};
const clickWithoutNavigation = link => {
  const preventDefaultOnce = event => {
    event.preventDefault();
  };
  document.addEventListener("click", preventDefaultOnce, {
    capture: true,
    once: true
  });
  try {
    link.click();
  } finally {
    document.removeEventListener("click", preventDefaultOnce, {
      capture: true
    });
  }
};
export const preFillForm = async () => {
  const applyButton = getFirstOrderedNodeSafe('.//a[child::span[text()="Apply To Position"]]') as HTMLAnchorElement;
  if (applyButton) {
    applyButton?.click();
    return;
  }
};
export const afterUploadResume = async () => {
  const attachedIndicator = await getTargetOrTimeout(() => {
    const attachedContainer = getFirstOrderedNode("//div[contains(@class, 'file-input-container') and .//span[text()='Attached']]");
    if (attachedContainer) return attachedContainer;
  }, () => false, 100);
  if (attachedIndicator) {
    await clearBreezyRepeatableSection(hardCodeConfig[HARDCODE_KEY.education].container);
    await clearBreezyRepeatableSection(hardCodeConfig[HARDCODE_KEY.workExperience].container);
    await clickAddItemButton(document, hardCodeConfig[HARDCODE_KEY.education].addButton, getOrderedNodes(hardCodeConfig[HARDCODE_KEY.education].container).length > 0 ? 0 : 1);
    await clickAddItemButton(document, hardCodeConfig[HARDCODE_KEY.workExperience].addButton, getOrderedNodes(hardCodeConfig[HARDCODE_KEY.workExperience].container).length > 0 ? 0 : 1);
  }
};
export const clearBreezyRepeatableSection = async (containerXpath, maxDeletions = 50) => {
  let deletedCount = 0;
  while (deletedCount < maxDeletions) {
    const sectionItem = getFirstOrderedNode(containerXpath, document);
    if (!sectionItem) break;
    const deleteButton = getFirstOrderedNode('.//a[normalize-space()="Delete"]', sectionItem);
    if (!deleteButton) break;
    clickWithoutNavigation(deleteButton);
    deletedCount += 1;
    await delay(300);
  }
  return deletedCount;
};
export const uploadResume = async resumeInfo => {
  const resumeInput = getFirstOrderedNode('//input[@name="cResume"]');
  if (resumeInput) await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo));
  await afterUploadResume();
};
export const uploadFiles = async (fileInput, dataTransfer) => {
  if (fileInput && dataTransfer) {
    try {
      fileInput.files = dataTransfer.files;
      fileInput.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
    } catch (error) {
      console.error("Error uploading files:", error);
      return;
    }
    await waitForBreezyResumeReady();
  }
};
export const waitForBreezyResumeReady = async (timeoutMs = 15000) => {
  const startTime = Date.now();
  const attachedContainer = await getTargetOrTimeout(() => getFirstOrderedNode("//div[contains(@class, 'file-input-container') and .//span[text()='Attached']]"), () => Date.now() - startTime > timeoutMs, Math.max(1, Math.ceil((timeoutMs - (Date.now() - startTime)) / 100)));
  if (!attachedContainer) return;
  const httpService = window.angular?.element?.(document.body)?.injector?.()?.get?.("$http");
  if (!httpService?.pendingRequests) {
    await waitForFormMutationsToSettle(attachedContainer, startTime, timeoutMs);
    return;
  }
  let idleSince = 0;
  while (Date.now() - startTime < timeoutMs) {
    if (httpService.pendingRequests.length === 0) {
      if (!idleSince) idleSince = Date.now();
      if (Date.now() - idleSince >= 500) return;
    } else idleSince = 0;
    await delay(100);
  }
};
const waitForFormMutationsToSettle = async (attachedContainer, startTime, timeoutMs, quietPeriodMs = 500, minWaitMs = 1000) => {
  if (typeof MutationObserver === "undefined") {
    await delay(minWaitMs);
    return;
  }
  const observeRoot = attachedContainer.closest("form") || document.body;
  let lastMutationTime = Date.now();
  const observer = new MutationObserver(() => {
    lastMutationTime = Date.now();
  });
  observer.observe(observeRoot, {
    attributes: true,
    childList: true,
    subtree: true
  });
  try {
    while (Date.now() - startTime < timeoutMs) {
      const elapsedMs = Date.now() - startTime;
      const quietMs = Date.now() - lastMutationTime;
      if (elapsedMs >= minWaitMs && quietMs >= quietPeriodMs) return;
      await delay(100);
    }
  } finally {
    observer.disconnect();
  }
};
function isEditableElement(element) {
  return !!element?.isConnected && !element.matches(":disabled") && !("readOnly" in element && element.readOnly);
}
function getChoiceLabelText(choiceInput) {
  return choiceInput.labels?.[0]?.textContent?.trim() || choiceInput.closest("label")?.textContent?.trim() || choiceInput.nextElementSibling?.textContent?.trim() || "";
}
export const fillInputField = async (input, value) => {
  if (!isEditableElement(input) || value == null || String(value) === "") return false;
  const valueText = String(value);
  const probeInput = input.cloneNode();
  probeInput.value = valueText;
  return !!(probeInput.value === valueText && probeInput.checkValidity()) && (input.focus(), input.value = valueText, input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), await delay(100), input.blur(), isEditableElement(input) && input.value === valueText && input.checkValidity());
};
export const fillNumberField = async (input, value) => {
  const rawValue = Array.isArray(value) && value.length === 1 ? value[0] : value;
  if (typeof rawValue !== "string" && typeof rawValue !== "number") return false;
  const numberText = String(rawValue).trim();
  return !!(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(numberText) && Number.isFinite(Number(numberText))) && fillInputField(input, numberText);
};
export const fillDateField = async (input, value) => {
  const rawDate = Array.isArray(value) ? value[0] : value;
  if (typeof rawDate !== "string" || !rawDate.trim() || !isEditableElement(input)) return false;
  let dateText = rawDate.trim();
  if (/^\d{4}$/.test(dateText)) dateText += "-01-01";else if (/^\d{4}[-/]\d{2}$/.test(dateText)) dateText = `${dateText.replace("/", "-")}-01`;
  const probeInput = input.cloneNode();
  probeInput.type = "date";
  probeInput.value = dateText;
  return !!(probeInput.value === dateText && probeInput.checkValidity()) && fillInputField(input, dateText);
};
export const fillSelectField = async (select, values) => {
  if (!isEditableElement(select) || !Array.isArray(values) || !values.length) return false;
  const matchedOption = findExactChoice(Array.from(select.options), values[0], option => option.text);
  return !(!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled")) && (select.value = matchedOption.value, select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), await delay(100), select.blur(), isEditableElement(select) && matchedOption.isConnected && matchedOption.selected && select.checkValidity());
};
export const fillRadioField = async (radios, value) => {
  const targetValue = Array.isArray(value) ? value[0] : value;
  const matchedRadio = findExactChoice(radios, targetValue, getChoiceLabelText);
  return !!(matchedRadio && isEditableElement(matchedRadio)) && (matchedRadio.checked || (matchedRadio.click(), matchedRadio.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), await delay(100), matchedRadio.blur()), isEditableElement(matchedRadio) && matchedRadio.checked);
};
export const fillCheckboxField = async (checkboxes, values) => {
  if (!Array.isArray(values) || !values.length || !checkboxes.length) return false;
  const matchedCheckboxes = values.map(value => findExactChoice(checkboxes, value, getChoiceLabelText));
  if (matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox || !isEditableElement(matchedCheckbox))) return false;
  for (const checkbox of new Set(matchedCheckboxes)) if (!checkbox.checked) {
    checkbox.click();
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: true
    }));
    await delay(100);
    checkbox.blur();
  }
  return matchedCheckboxes.every(filledCheckbox => isEditableElement(filledCheckbox) && filledCheckbox.checked);
};
export const clickDeleteItemButton = async container => {
  if (!container) return;
  const deleteButtons = getOrderedNodes('.//a[text()="Delete"]', container) || [];
  for (const deleteButton of deleteButtons) {
    clickWithoutNavigation(deleteButton);
    await delay(300);
  }
};
export const clickAddItemButton = async (root, addButtonXpath, clickCount) => {
  if (!(clickCount <= 0)) {
    for (let i = 0; i < clickCount; i++) {
      const addButton = getFirstOrderedNode(addButtonXpath, root);
      if (!addButton) break;
      clickWithoutNavigation(addButton);
      await delay(500);
    }
    await delay(500);
  }
};
export const ensureEducationAndWorkExperienceContainers = async () => {
  for (const sectionConfig of [hardCodeConfig[HARDCODE_KEY.education], hardCodeConfig[HARDCODE_KEY.workExperience]]) {
    const addButton = getFirstOrderedNode(sectionConfig.addButton, document);
    const containers = getOrderedNodes(sectionConfig.container, document);
    if (addButton && containers.length === 0) await clickAddItemButton(document, sectionConfig.addButton, 1);
  }
};
export const blurPage = () => {
  const activeElement = document.activeElement as HTMLElement;
  if (activeElement) activeElement.blur();
};
export const getSnapshot = rules => {
  const snapshot: Record<string, any> = {};
  for (const rule of rules) {
    const label = rule.label;
    if (!label) continue;
    const typedRule = rule;
    switch (rule.type) {
      case FIELD_TYPE.TEXT:
      case FIELD_TYPE.DATE:
        {
          const input = typedRule.$input;
          snapshot[label] = input?.value || "";
          break;
        }
      case FIELD_TYPE.SELECT:
        {
          const select = typedRule.$input;
          if (select && select.selectedIndex >= 0) {
            const selectedOption = select.options[select.selectedIndex];
            snapshot[label] = selectedOption?.text?.trim() || "";
          } else snapshot[label] = "";
          break;
        }
      case FIELD_TYPE.RADIO:
        {
          const radios = typedRule.$input;
          const checkedRadio = radios?.find(radio => radio.checked);
          if (checkedRadio) {
            const radioLabel = checkedRadio.closest("label") || checkedRadio.nextElementSibling;
            snapshot[label] = radioLabel?.textContent?.trim() || checkedRadio.value;
          } else snapshot[label] = "";
          break;
        }
      case FIELD_TYPE.CHECKBOX:
        {
          const checkboxes = typedRule.$checkboxs;
          const checkedLabels = [];
          if (checkboxes) {
            for (const checkbox of checkboxes) if (checkbox.checked) {
              const checkboxLabel = checkbox.closest("label") || checkbox.nextElementSibling;
              checkedLabels.push(checkboxLabel?.textContent?.trim() || checkbox.value);
            }
          }
          snapshot[label] = checkedLabels;
        }
    }
  }
  const educationItems = getOrderedNodes(hardCodeConfig[HARDCODE_KEY.education].snapshot);
  if (educationItems.length > 0) {
    const educationFields = hardCodeConfig[HARDCODE_KEY.education].fields;
    const educationEntries = [];
    for (const educationItem of educationItems) {
      const educationEntry = {};
      for (const educationField of educationFields) {
        const educationInput = getFirstOrderedNode(educationField.xpath, educationItem) as HTMLInputElement;
        educationEntry[educationField.key] = educationInput?.value || "";
      }
      if (!Object.values(educationEntry).every(fieldValue => !fieldValue)) educationEntries.push(educationEntry);
    }
    snapshot.education = educationEntries;
  }
  const employmentItems = getOrderedNodes(hardCodeConfig[HARDCODE_KEY.workExperience].snapshot);
  if (employmentItems.length > 0) {
    const employmentFields = hardCodeConfig[HARDCODE_KEY.workExperience].fields;
    const employmentEntries = [];
    for (const employmentItem of employmentItems) {
      const employmentEntry = {};
      for (const employmentField of employmentFields) {
        const employmentInput = getFirstOrderedNode(employmentField.xpath, employmentItem) as HTMLInputElement;
        employmentEntry[employmentField.key] = employmentInput?.value || "";
      }
      if (!Object.values(employmentEntry).every(fieldValue => !fieldValue)) employmentEntries.push(employmentEntry);
    }
    snapshot.employment = employmentEntries;
  }
  return snapshot;
};
export const submitObserver = submitButton => {
  if (!submitButton) return;
  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) mutation.type;
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
};
