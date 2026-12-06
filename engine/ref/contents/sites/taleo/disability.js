var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getDisabilityOptionText", () => getDisabilityOptionText),
  parcelHelpers.export(
    exports,
    "getTaleoDisabilityIframeRules",
    () => getTaleoDisabilityIframeRules
  );
var _enums = require("~core/enums");
let DISABILITY_IFRAME_SELECTOR = 'iframe#document-html-viewer, iframe[name="document-html-viewer"], iframe.document-html-viewer';
function getDisabilityOptionText(input) {
  let label = input.labels?.[0] ?? input.parentElement;
  return label?.textContent?.replace(/\s+/g, " ").trim() || ""
}
function isEditableInput(input) {
  return !input.readOnly
    && !input.matches(':disabled, [type="hidden"]')
    && !input.closest("[hidden], [aria-hidden='true']")
}
function getTaleoDisabilityIframeRules() {
  let rules = [];
  for (let iframe of document.querySelectorAll(DISABILITY_IFRAME_SELECTOR)) {
    if (!iframe.getClientRects().length || iframe.closest("[hidden], [aria-hidden='true']")) continue;
    let{ visibility: visibility } = window.getComputedStyle(iframe);
    if ("hidden" === visibility || "collapse" === visibility) continue;
    let iframeDocument = iframe.contentDocument;
    if (!iframeDocument?.body
      || !/\bVoluntary Self-Identification of Disability\b/i.test(iframeDocument.body.textContent || ""))
      continue;
    let inputs = Array.from(iframeDocument.querySelectorAll("input")).filter(isEditableInput);
    for (let[inputId, fieldLabel]of [["10106", "Name"], ["10107", "Date"]]) {
      let input = inputs.find(candidate => candidate.id === inputId);
      input
        && ["text", "date"].includes(input.type)
        && rules.push({
          type: "Date" === fieldLabel ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT,
          label: fieldLabel,
          required: true,
          $input: input,
          $label: input.labels?.[0] ?? input,
          description: "Date" === fieldLabel
            ? `This is the Voluntary Self-Identification of Disability signature date. Use ${"date" === input.type ? "YYYY-MM-DD" : "MM/DD/YYYY"} format.`
            : "Full candidate name for the Voluntary Self-Identification of Disability."
        })
    }
    let disabilityOptions = inputs.filter(input => ["checkbox", "radio"].includes(input.type)
      && /^(?:yes,? i have a disability|no,? i do not have a disability|i do not want to answer)\b/i.test(getDisabilityOptionText(input)));
    3 === disabilityOptions.length
      && rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: "Disability",
        required: false,
        options: disabilityOptions.map(getDisabilityOptionText),
        $label: disabilityOptions[0].labels?.[0] ?? disabilityOptions[0],
        $checkboxs: disabilityOptions
      })
  }
  return rules
}
