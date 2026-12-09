export function getRecruiterflowSubmitButton(root = document) {
  return Array.from(root.querySelectorAll("button#submit-application-button, button.submit-application-button")).find(button => button.isConnected && !button.matches(":disabled") && button.getAttribute("aria-disabled") !== "true" && !button.closest("#tailorit-helper-id") && button.checkVisibility()) || null;
}
