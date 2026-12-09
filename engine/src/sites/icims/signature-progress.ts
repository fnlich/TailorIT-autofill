import { updateFieldFocusRuleTarget } from "../../core/dom";
import { readChoiceText } from "./rules";
export function getIcimsSignatureControls(root = document) {
  return Array.from(root.querySelectorAll<HTMLInputElement>('#icims_f_signature, form.iCIMS_FormMainStyle input[type="checkbox"], table.iCIMS_dependentGroupTable input[type="checkbox"]')).filter(input => input.type === "checkbox" && [input.id, input.name, input.getAttribute("aria-label"), readChoiceText(input, "checkbox")].join(" ").toLowerCase().includes("signature"));
}
export function bindIcimsSignatureProgress(progress, doc = document) {
  let isDisposed = false;
  let lastStateSnapshot = "";
  let trackedLabels = new Set();
  const syncSignatureProgress = () => {
    if (isDisposed) return;
    const visibleControls = getIcimsSignatureControls(doc).filter((control: any) => control.isConnected && control.offsetParent !== null && !control.disabled);
    const signatureFields = visibleControls.map((input: HTMLInputElement, index) => ({
      input,
      label: visibleControls.length === 1 ? "Signature" : `Signature (${index + 1})`,
      required: input.required || input.getAttribute("aria-required") === "true" || input.getAttribute("i_required") === "true"
    }));
    const stateSnapshot = JSON.stringify(signatureFields.map(({
      input,
      label,
      required
    }) => [label, required, (input as HTMLInputElement).checked]));
    for (const {
      input,
      label
    } of signatureFields) updateFieldFocusRuleTarget(label, input);
    if (stateSnapshot === lastStateSnapshot) return;
    lastStateSnapshot = stateSnapshot;
    const currentLabels = new Set(signatureFields.map(signatureField => signatureField.label));
    const removedLabels = new Set([...trackedLabels].filter(label => !currentLabels.has(label)));
    for (const {
      input,
      label,
      required
    } of (removedLabels.size && (progress.fieldStatus.fieldRequiredStatus = progress.fieldStatus.fieldRequiredStatus.filter(entry => !removedLabels.has(entry.label)), progress.fieldStatus.filledFields = progress.fieldStatus.filledFields.filter(label => !removedLabels.has(label)), progress.fieldStatus.missingFields = progress.fieldStatus.missingFields.filter(label => !removedLabels.has(label))), signatureFields)) {
      progress.replaceFieldRequiredStatus({
        label,
        required
      });
      if ((input as HTMLInputElement).checked) progress.updateFilledProgress(label);else progress.updateMissedProgress(label);
    }
    trackedLabels = currentLabels;
    progress.syncProgress();
  };
  syncSignatureProgress();
  doc.addEventListener("input", syncSignatureProgress, true);
  doc.addEventListener("change", syncSignatureProgress, true);
  const observer = new doc.defaultView.MutationObserver(syncSignatureProgress);
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["checked", "required", "aria-required", "i_required", "disabled", "hidden", "style", "class"]
  });
  return () => {
    isDisposed = true;
    observer.disconnect();
    doc.removeEventListener("input", syncSignatureProgress, true);
    doc.removeEventListener("change", syncSignatureProgress, true);
  };
}
