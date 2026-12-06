var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isAdpInputAccepted(input) {
  let currentInput = input.id ? document.getElementById(input.id) : input;
  if (!(currentInput instanceof HTMLInputElement || currentInput instanceof HTMLTextAreaElement)
    || !currentInput.isConnected
    || currentInput.disabled
    || currentInput.readOnly
    || !currentInput.value.trim()
    || !currentInput.validity.valid)
    return false;
  let fieldContainer = currentInput.closest(".qMainDiv, .mdf-validated-field, .additional-question"),
    errorElements = fieldContainer
      ? Array.from(fieldContainer.querySelectorAll(".vdl-validation-error, [role='alert']"))
        .filter(errorElement => errorElement.closest(".qMainDiv, .mdf-validated-field, .additional-question") === fieldContainer)
      : [];
  for (let attributeName of ["aria-errormessage", "aria-describedby"])
    for (let referencedId of (currentInput.getAttribute(attributeName) || "").split(/\s+/).filter(Boolean)) {
      let referencedElement = document.getElementById(referencedId);
      referencedElement
        && ("aria-errormessage" === attributeName || referencedElement.matches(".vdl-validation-error, [role='alert']"))
        && errorElements.push(referencedElement)
    }
  return errorElements.every(errorElement => !errorElement.textContent?.trim())
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAdpInputAccepted", () => isAdpInputAccepted)
