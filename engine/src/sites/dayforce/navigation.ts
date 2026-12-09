import { getDayforceAuthPageMode } from "./auth";
export function getDayforceRegistrationNextTarget({
  root = document,
  url,
  isVisible = element => !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== "hidden"
}: Record<string, any> = {}) {
  if (getDayforceAuthPageMode(url) !== "register") return null;
  const mainElements = Array.from(root.querySelectorAll("main"));
  if (mainElements.length !== 1 || !isVisible(mainElements[0])) return null;
  const nextButtonHosts = Array.from(mainElements[0].querySelectorAll('evr-button[label="Next"][type="submit"]'));
  if (nextButtonHosts.length !== 1 || !isVisible(nextButtonHosts[0])) return null;
  const submitButtons = Array.from(nextButtonHosts[0].shadowRoot?.querySelectorAll('button[type="submit"][aria-label="Next"]') ?? []);
  if (submitButtons.length !== 1) return null;
  const nextButton = submitButtons[0] as HTMLButtonElement;
  return !isVisible(nextButton) || nextButton.disabled || nextButton.getAttribute("aria-disabled") === "true" ? null : {
    element: nextButton,
    type: "continue",
    suppressClickTracking: true
  };
}
