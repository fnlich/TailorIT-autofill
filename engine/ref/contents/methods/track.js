var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "dedup_fields", () => dedup_fields),
  parcelHelpers.export(exports, "sendProgressMessage", () => sendProgressMessage),
  parcelHelpers.export(exports, "sendProgressPatchMessage", () => sendProgressPatchMessage),
  parcelHelpers.export(exports, "sendHttpStatusMessage", () => sendHttpStatusMessage),
  parcelHelpers.export(exports, "generateSubmitStatus", () => generateSubmitStatus),
  parcelHelpers.export(exports, "postStatus", () => postStatus),
  parcelHelpers.export(exports, "getSubmitButton", () => getSubmitButton),
  parcelHelpers.export(exports, "bindSubmitButton", () => bindSubmitButton);
var _lodashEs = require("lodash-es"),
  _messaging = require("@plasmohq/messaging"),
  _autofillProgressProtocol = require("~core/autofill-progress-protocol"),
  _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _xpath = require("~core/xpath"),
  _string = require("~utils/string"),
  _autofillFieldReporting = require("~utils/autofill-field-reporting");
function dedup_fields(missingFieldLabels, filledFieldLabels) {
  let seenFields = new Set([]), missingFields = [], filledFields = [];
  for (let missingField of missingFieldLabels)
    missingField
      && (missingField = missingField.replace("*", "").trim(),
        seenFields.has(missingField) || (missingFields.push(missingField),
          seenFields.add(missingField)));
  for (let filledField of (seenFields = new Set([]), filledFieldLabels))
    filledField
      && (filledField = filledField.replace("*", "").trim(),
        seenFields.has(filledField) || (filledFields.push(filledField), seenFields.add(filledField)));
  return { missingFields: missingFields, filledFields: filledFields }
}
function postResultToTopFrame(progressData) {
  "undefined" != typeof window
    && window.top.postMessage(
      (0, _string.cleanObject)({ type: _enums.MESSAGE_EVENTS.updateResultFromIframe, data: progressData }),
      { targetOrigin: "*" }
    )
}
function sendProgressMessage(autoFillResult, sessionId = (0, _autofillProgressProtocol.createAutofillProgressSessionId)(), userAutoFillResponse) {
  postResultToTopFrame({
    version: _autofillProgressProtocol.AUTOFILL_PROGRESS_PROTOCOL_VERSION,
    kind: "snapshot",
    sessionId: sessionId,
    data: {
      missingFields: autoFillResult.missingFields,
      filledFields: autoFillResult.filledFields,
      fieldRequiredStatus: autoFillResult.fieldRequiredStatus.map(fieldStatus => ({
        label: fieldStatus.label,
        required: fieldStatus.required,
        ...fieldStatus.metadata ? { metadata: fieldStatus.metadata } : {}
      })),
      fieldItemResults: autoFillResult.fieldItemResults,
      sectionResults: autoFillResult.sectionResults,
      currentField: autoFillResult.currentField ?? null,
      userAutoFillResponse: userAutoFillResponse
    }
  })
}
function sendProgressPatchMessage(progressPatch) {
  postResultToTopFrame({
    version: _autofillProgressProtocol.AUTOFILL_PROGRESS_PROTOCOL_VERSION,
    kind: "patch",
    ...progressPatch
  })
}
function sendHttpStatusMessage(httpStatus) {
  window !== window.top
    && window.top?.postMessage(
      {
        type: _enums.MESSAGE_EVENTS.sendHttpStatusIframe,
        httpStatus: _string.isStringNumber(httpStatus) ? Number(httpStatus) : httpStatus
      },
      { targetOrigin: "*" }
    )
}
function generateSubmitStatus(status, autoFillResult, timing, isFieldIncluded = () => true) {
  let fieldRequiredStatus = autoFillResult.fieldRequiredStatus.filter(fieldStatus => isFieldIncluded(fieldStatus.label)),
    filledFields = autoFillResult.filledFields.filter(isFieldIncluded),
    missingFields = autoFillResult.missingFields.filter(isFieldIncluded),
    totalFields = fieldRequiredStatus.map(fieldStatus => fieldStatus.label),
    requiredFields = fieldRequiredStatus.filter(fieldStatus => fieldStatus.required)
      .map(requiredFieldStatus => requiredFieldStatus.label),
    filledTotalFields = (0, _lodashEs.intersection)(totalFields, filledFields),
    filledRequiredFields = (0, _lodashEs.intersection)(requiredFields, filledFields),
    submitStatus = {
      status: status,
      url: window.location.href,
      version: (0, _utils.getExtensionVersion)(),
      requiredFields: requiredFields,
      missingFields: missingFields,
      filledFields: filledFields,
      filledCount: filledTotalFields.length,
      requiredCount: requiredFields.length,
      filledRequiredCount: filledRequiredFields.length,
      filledRequiredFields: filledRequiredFields,
      totalCount: totalFields.length,
      totalFields: totalFields,
      userInput: [],
      rulesTime: timing.rulesParseStartTime && timing.requestStartTime
        ? Number(((timing.requestStartTime - timing.rulesParseStartTime) / 1e3).toFixed(2))
        : 0,
      requestTime: timing.requestStartTime && timing.fillStartTime
        ? Number(((timing.fillStartTime - timing.requestStartTime) / 1e3).toFixed(2))
        : 0,
      fillTime: timing.fillStartTime ? Number(((Date.now() - timing.fillStartTime) / 1e3).toFixed(2)) : 0,
      formData: Object.fromEntries(Object.entries((0, _utils.collectFormDataWithRepeatingGroups)())
        .filter(([fieldKey, fieldData]) => isFieldIncluded(fieldKey) && ("string" != typeof fieldData?.label || isFieldIncluded(fieldData.label))))
    };
  return (0, _autofillFieldReporting.filterAutofillSubmitStatusSections)(
    submitStatus,
    autoFillResult.fieldRequiredStatus
  )
}
async function postStatus(status, autoFillResult, timing, isFieldIncluded, fillOutcome) {
  let submitStatus = generateSubmitStatus(status, autoFillResult, timing, isFieldIncluded);
  fillOutcome && (submitStatus.fillOutcome = fillOutcome),
    await (0, _messaging.sendToBackground)({
      name: "saveSubmitStatus",
      body: { submitStatus: submitStatus, status: "filling" }
    })
}
function getSubmitButton(buttonText) {
  if (!buttonText) return;
  let normalizedButtonText = buttonText.trim().toLowerCase(),
    buttonCandidates = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]')),
    exactMatchButton = buttonCandidates.find(button => {
      let buttonLabel = button.textContent?.trim().toLowerCase()
        || button.getAttribute("value")?.trim().toLowerCase()
        || button.getAttribute("aria-label")?.trim().toLowerCase()
        || "";
      return buttonLabel === normalizedButtonText
    });
  if (exactMatchButton) return exactMatchButton;
  let partialMatchButton = buttonCandidates.find(button => {
    let buttonLabel = button.textContent?.trim().toLowerCase()
      || button.getAttribute("value")?.trim().toLowerCase()
      || button.getAttribute("aria-label")?.trim().toLowerCase()
      || "";
    return buttonLabel.includes(normalizedButtonText)
  });
  if (partialMatchButton) return partialMatchButton;
  let buttonXPath = `//*[contains(text(), ${(0, _xpath.escapeXPath)(buttonText)}) or contains(@value, ${(0, _xpath.escapeXPath)(buttonText)})]`;
  return (0, _xpath.getFirstOrderedNode)(buttonXPath)
}
function bindSubmitButton(buttonText, autoFillResult, timing, signal, isFieldIncluded) {
  let submitButton = getSubmitButton(buttonText);
  submitButton
    && submitButton.addEventListener(
      "click",
      event => handleSubmitButtonClick(event, autoFillResult, timing, isFieldIncluded),
      { signal: signal }
    )
}
async function handleSubmitButtonClick(event, autoFillResult, timing, isFieldIncluded) {
  let submittedForm = event.target,
    submitStatus = generateSubmitStatus("submit", autoFillResult, timing, isFieldIncluded),
    errorClassNames = ["field-error-msg", "helper-text--error"],
    errorSelector = errorClassNames.map(className => `.${className}`).join(","),
    errorElements = document.querySelectorAll(errorSelector);
  (0, _lodashEs.isEmpty)(errorElements)
    && await (0, _messaging.sendToBackground)({
      name: "saveSubmitStatus",
      body: { submitStatus: submitStatus, status: "submit", submittedForm: submittedForm }
    })
}
