import { intersection, isEmpty } from "lodash-es";
import { sendToBackground } from "../../platform/messaging";
import { createAutofillProgressSessionId, AUTOFILL_PROGRESS_PROTOCOL_VERSION } from "../../core/autofill-progress-protocol";
import { MESSAGE_EVENTS } from "../../constants/core-enums";
import { getExtensionVersion, collectFormDataWithRepeatingGroups } from "../../core/utils";
import { escapeXPath, getFirstOrderedNode } from "../../core/xpath";
import { cleanObject, isStringNumber } from "../../utils/string";
import { filterAutofillSubmitStatusSections } from "../../utils/autofill-field-reporting";
import { ERROR_CLASS_NAMES } from "../../constants/fill/crawler";
export function dedup_fields(missingFieldLabels, filledFieldLabels) {
  let seenFields = new Set([]);
  const missingFields = [];
  const filledFields = [];
  for (let missingField of missingFieldLabels) if (missingField) {
    missingField = missingField.replace("*", "").trim();
    if (!seenFields.has(missingField)) {
      missingFields.push(missingField);
      seenFields.add(missingField);
    }
  }
  for (let filledField of (seenFields = new Set([]), filledFieldLabels)) if (filledField) {
    filledField = filledField.replace("*", "").trim();
    if (!seenFields.has(filledField)) {
      filledFields.push(filledField);
      seenFields.add(filledField);
    }
  }
  return {
    missingFields,
    filledFields
  };
}
function postResultToTopFrame(progressData) {
  if (typeof window !== "undefined") window.top.postMessage(cleanObject({
    type: MESSAGE_EVENTS.updateResultFromIframe,
    data: progressData
  }), {
    targetOrigin: "*"
  });
}
export function sendProgressMessage(autoFillResult, sessionId = createAutofillProgressSessionId(), userAutoFillResponse?) {
  postResultToTopFrame({
    version: AUTOFILL_PROGRESS_PROTOCOL_VERSION,
    kind: "snapshot",
    sessionId,
    data: {
      missingFields: autoFillResult.missingFields,
      filledFields: autoFillResult.filledFields,
      fieldRequiredStatus: autoFillResult.fieldRequiredStatus.map(fieldStatus => ({
        label: fieldStatus.label,
        required: fieldStatus.required,
        ...(fieldStatus.metadata ? {
          metadata: fieldStatus.metadata
        } : {})
      })),
      fieldItemResults: autoFillResult.fieldItemResults,
      sectionResults: autoFillResult.sectionResults,
      currentField: autoFillResult.currentField ?? null,
      userAutoFillResponse
    }
  });
}
export function sendProgressPatchMessage(progressPatch) {
  postResultToTopFrame({
    version: AUTOFILL_PROGRESS_PROTOCOL_VERSION,
    kind: "patch",
    ...progressPatch
  });
}
export function sendHttpStatusMessage(httpStatus) {
  if (window !== window.top) window.top?.postMessage({
    type: MESSAGE_EVENTS.sendHttpStatusIframe,
    httpStatus: isStringNumber(httpStatus) ? Number(httpStatus) : httpStatus
  }, {
    targetOrigin: "*"
  });
}
export function generateSubmitStatus(status, autoFillResult, timing, isFieldIncluded: (...args: any[]) => any = () => true) {
  const fieldRequiredStatus = autoFillResult.fieldRequiredStatus.filter(fieldStatus => isFieldIncluded(fieldStatus.label));
  const filledFields = autoFillResult.filledFields.filter(isFieldIncluded);
  const missingFields = autoFillResult.missingFields.filter(isFieldIncluded);
  const totalFields = fieldRequiredStatus.map(fieldStatus => fieldStatus.label);
  const requiredFields = fieldRequiredStatus.filter(fieldStatus => fieldStatus.required).map(requiredFieldStatus => requiredFieldStatus.label);
  const filledTotalFields = intersection(totalFields, filledFields);
  const filledRequiredFields = intersection(requiredFields, filledFields);
  const submitStatus = {
    status,
    url: window.location.href,
    version: getExtensionVersion(),
    requiredFields,
    missingFields,
    filledFields,
    filledCount: filledTotalFields.length,
    requiredCount: requiredFields.length,
    filledRequiredCount: filledRequiredFields.length,
    filledRequiredFields,
    totalCount: totalFields.length,
    totalFields,
    userInput: [],
    rulesTime: timing.rulesParseStartTime && timing.requestStartTime ? Number(((timing.requestStartTime - timing.rulesParseStartTime) / 1000).toFixed(2)) : 0,
    requestTime: timing.requestStartTime && timing.fillStartTime ? Number(((timing.fillStartTime - timing.requestStartTime) / 1000).toFixed(2)) : 0,
    fillTime: timing.fillStartTime ? Number(((Date.now() - timing.fillStartTime) / 1000).toFixed(2)) : 0,
    formData: Object.fromEntries(Object.entries(collectFormDataWithRepeatingGroups()).filter(([fieldKey, fieldData]) => isFieldIncluded(fieldKey) && (typeof (fieldData as any)?.label !== "string" || isFieldIncluded((fieldData as any).label))))
  };
  return filterAutofillSubmitStatusSections(submitStatus, autoFillResult.fieldRequiredStatus);
}
export async function postStatus(status, autoFillResult, timing, isFieldIncluded?, fillOutcome?) {
  const submitStatus = generateSubmitStatus(status, autoFillResult, timing, isFieldIncluded);
  if (fillOutcome) submitStatus.fillOutcome = fillOutcome;
  await sendToBackground({
    name: "saveSubmitStatus",
    body: {
      submitStatus,
      status: "filling"
    }
  });
}
export function getSubmitButton(buttonText) {
  if (!buttonText) return;
  const normalizedButtonText = buttonText.trim().toLowerCase();
  const buttonCandidates = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]'));
  const exactMatchButton = buttonCandidates.find(button => {
    const buttonLabel = button.textContent?.trim().toLowerCase() || button.getAttribute("value")?.trim().toLowerCase() || button.getAttribute("aria-label")?.trim().toLowerCase() || "";
    return buttonLabel === normalizedButtonText;
  });
  if (exactMatchButton) return exactMatchButton;
  const partialMatchButton = buttonCandidates.find(button => {
    const buttonLabel = button.textContent?.trim().toLowerCase() || button.getAttribute("value")?.trim().toLowerCase() || button.getAttribute("aria-label")?.trim().toLowerCase() || "";
    return buttonLabel.includes(normalizedButtonText);
  });
  if (partialMatchButton) return partialMatchButton;
  const buttonXPath = `//*[contains(text(), ${escapeXPath(buttonText)}) or contains(@value, ${escapeXPath(buttonText)})]`;
  return getFirstOrderedNode(buttonXPath);
}
export function bindSubmitButton(buttonText, autoFillResult, timing, signal?, isFieldIncluded?) {
  const submitButton = getSubmitButton(buttonText);
  if (submitButton) submitButton.addEventListener("click", event => handleSubmitButtonClick(event, autoFillResult, timing, isFieldIncluded), {
    signal
  });
}
async function handleSubmitButtonClick(event, autoFillResult, timing, isFieldIncluded) {
  const submittedForm = event.target;
  const submitStatus = generateSubmitStatus("submit", autoFillResult, timing, isFieldIncluded);
  const errorSelector = ERROR_CLASS_NAMES.map(className => `.${className}`).join(",");
  const errorElements = document.querySelectorAll(errorSelector);
  if (isEmpty(errorElements)) await sendToBackground({
    name: "saveSubmitStatus",
    body: {
      submitStatus,
      status: "submit",
      submittedForm
    }
  });
}
