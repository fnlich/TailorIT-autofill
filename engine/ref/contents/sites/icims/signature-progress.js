var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getIcimsSignatureControls", () => getIcimsSignatureControls),
  parcelHelpers.export(exports, "bindIcimsSignatureProgress", () => bindIcimsSignatureProgress);
var _dom = require("~core/dom"), _rules = require("./rules");
function getIcimsSignatureControls(root = document) {
  return Array.from(root.querySelectorAll('#icims_f_signature, form.iCIMS_FormMainStyle input[type="checkbox"], table.iCIMS_dependentGroupTable input[type="checkbox"]'))
    .filter(input => "checkbox" === input.type
      && [input.id, input.name, input.getAttribute("aria-label"), (0, _rules.readChoiceText)(input, "checkbox")]
        .join(" ")
        .toLowerCase()
        .includes("signature"))
}
function bindIcimsSignatureProgress(progress, doc = document) {
  let isDisposed = false,
    lastStateSnapshot = "",
    trackedLabels = new Set,
    syncSignatureProgress = () => {
      if (isDisposed) return;
      let visibleControls = getIcimsSignatureControls(doc)
          .filter(control => control.isConnected && null !== control.offsetParent && !control.disabled),
        signatureFields = visibleControls.map((input, index) => ({
          input: input,
          label: 1 === visibleControls.length ? "Signature" : `Signature (${index + 1})`,
          required: input.required || "true" === input.getAttribute("aria-required") || "true" === input.getAttribute("i_required")
        })),
        stateSnapshot = JSON.stringify(signatureFields.map(({ input: input, label: label, required: required }) => [label, required, input.checked]));
      for (let{ input: input, label: label }of signatureFields)
        (0, _dom.updateFieldFocusRuleTarget)(label, input);
      if (stateSnapshot === lastStateSnapshot) return;
      lastStateSnapshot = stateSnapshot;
      let currentLabels = new Set(signatureFields.map(signatureField => signatureField.label)),
        removedLabels = new Set([...trackedLabels].filter(label => !currentLabels.has(label)));
      for (let{ input: input, label: label, required: required }of (removedLabels.size
        && (progress.fieldStatus.fieldRequiredStatus = progress.fieldStatus.fieldRequiredStatus.filter(entry => !removedLabels.has(entry.label)),
          progress.fieldStatus.filledFields = progress.fieldStatus.filledFields.filter(label => !removedLabels.has(label)),
          progress.fieldStatus.missingFields = progress.fieldStatus.missingFields.filter(label => !removedLabels.has(label))),
        signatureFields))
        progress.replaceFieldRequiredStatus({ label: label, required: required }),
          input.checked ? progress.updateFilledProgress(label) : progress.updateMissedProgress(label);
      trackedLabels = currentLabels, progress.syncProgress()
    };
  syncSignatureProgress(),
    doc.addEventListener("input", syncSignatureProgress, true),
    doc.addEventListener("change", syncSignatureProgress, true);
  let observer = new doc.defaultView.MutationObserver(syncSignatureProgress);
  return observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["checked", "required", "aria-required", "i_required", "disabled", "hidden", "style", "class"]
  }),
    () => {
      isDisposed = true,
        observer.disconnect(),
        doc.removeEventListener("input", syncSignatureProgress, true),
        doc.removeEventListener("change", syncSignatureProgress, true)
    }
}
