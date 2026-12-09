export function isAdpInputAccepted(input) {
  const currentInput = input.id ? document.getElementById(input.id) : input;
  if (!(currentInput instanceof HTMLInputElement || currentInput instanceof HTMLTextAreaElement) || !currentInput.isConnected || currentInput.disabled || currentInput.readOnly || !currentInput.value.trim() || !currentInput.validity.valid) return false;
  const fieldContainer = currentInput.closest(".qMainDiv, .mdf-validated-field, .additional-question");
  const errorElements = fieldContainer ? Array.from(fieldContainer.querySelectorAll(".vdl-validation-error, [role='alert']")).filter(errorElement => errorElement.closest(".qMainDiv, .mdf-validated-field, .additional-question") === fieldContainer) : [];
  for (const attributeName of ["aria-errormessage", "aria-describedby"]) for (const referencedId of (currentInput.getAttribute(attributeName) || "").split(/\s+/).filter(Boolean)) {
    const referencedElement = document.getElementById(referencedId);
    if (referencedElement && (attributeName === "aria-errormessage" || referencedElement.matches(".vdl-validation-error, [role='alert']"))) errorElements.push(referencedElement);
  }
  return errorElements.every(errorElement => !errorElement.textContent?.trim());
}
