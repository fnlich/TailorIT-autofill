import { FIELD_TYPE } from "../../constants/core-enums";
import { DISABILITY_IFRAME_SELECTOR } from "../../constants/sites/taleo";
export function getDisabilityOptionText(input) {
  const label = input.labels?.[0] ?? input.parentElement;
  return label?.textContent?.replace(/\s+/g, " ").trim() || "";
}
function isEditableInput(input) {
  return !input.readOnly && !input.matches(':disabled, [type="hidden"]') && !input.closest("[hidden], [aria-hidden='true']");
}
export function getTaleoDisabilityIframeRules() {
  const rules = [];
  for (const iframe of document.querySelectorAll<HTMLIFrameElement>(DISABILITY_IFRAME_SELECTOR)) {
    if (!iframe.getClientRects().length || iframe.closest("[hidden], [aria-hidden='true']")) continue;
    const {
      visibility
    } = window.getComputedStyle(iframe);
    if (visibility === "hidden" || visibility === "collapse") continue;
    const iframeDocument = iframe.contentDocument;
    if (!iframeDocument?.body || !/\bVoluntary Self-Identification of Disability\b/i.test(iframeDocument.body.textContent || "")) continue;
    const inputs = Array.from(iframeDocument.querySelectorAll("input")).filter(isEditableInput);
    for (const [inputId, fieldLabel] of [["10106", "Name"], ["10107", "Date"]]) {
      const input = inputs.find(candidate => candidate.id === inputId);
      if (input && ["text", "date"].includes(input.type)) rules.push({
        type: fieldLabel === "Date" ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT,
        label: fieldLabel,
        required: true,
        $input: input,
        $label: input.labels?.[0] ?? input,
        description: fieldLabel === "Date" ? `This is the Voluntary Self-Identification of Disability signature date. Use ${input.type === "date" ? "YYYY-MM-DD" : "MM/DD/YYYY"} format.` : "Full candidate name for the Voluntary Self-Identification of Disability."
      });
    }
    const disabilityOptions = inputs.filter(input => ["checkbox", "radio"].includes(input.type) && /^(?:yes,? i have a disability|no,? i do not have a disability|i do not want to answer)\b/i.test(getDisabilityOptionText(input)));
    if (disabilityOptions.length === 3) rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: "Disability",
      required: false,
      options: disabilityOptions.map(getDisabilityOptionText),
      $label: disabilityOptions[0].labels?.[0] ?? disabilityOptions[0],
      $checkboxs: disabilityOptions
    });
  }
  return rules;
}
