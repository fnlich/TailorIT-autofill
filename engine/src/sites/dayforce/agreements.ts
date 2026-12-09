import { sendToBackground } from "../../platform/messaging";
import { getDayforceAuthPageMode } from "./auth";
import { openDayforcePolicyLink } from "./policy-link";
import { DAYFORCE_AGREEMENT_CHECKBOX_LABEL, CHECKBOX_SELECTOR } from "../../constants/sites/dayforce";
const acceptedCheckboxes = new WeakSet();
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== "hidden";
}
export async function acceptDayforceRegistrationAgreements({
  root = document,
  url,
  isVisible = isElementVisible,
  openPolicyLink = link => openDayforcePolicyLink(link, policyUrl => sendToBackground({
    name: "openDayforcePolicyTab",
    body: {
      url: policyUrl
    }
  })),
  settle = () => new Promise(resolve => setTimeout(resolve, 100))
}: Record<string, any> = {}) {
  if (getDayforceAuthPageMode(url) !== "register") return false;
  const findAgreementControls = () => {
    const mains = Array.from(root.querySelectorAll("main"));
    if (mains.length !== 1 || !isVisible(mains[0])) return null;
    const queryUniqueVisible = selector => {
      const matches = Array.from(mains[0].querySelectorAll(selector));
      return matches.length === 1 && isVisible(matches[0]) ? matches[0] : null;
    };
    const privacyLink = queryUniqueVisible('a[href="https://www.dayforce.com/privacy"][target="_blank"]');
    const termsLink = queryUniqueVisible('a[href="https://www.dayforce.com/terms"][target="_blank"]');
    const checkboxHosts = Array.from(mains[0].querySelectorAll(`evr-checkbox[arialabelcheckbox="${DAYFORCE_AGREEMENT_CHECKBOX_LABEL}"]`));
    if (checkboxHosts.length > 1 || checkboxHosts.length === 1 && !isVisible(checkboxHosts[0])) return null;
    const checkboxes = [...Array.from(mains[0].querySelectorAll(CHECKBOX_SELECTOR)), ...Array.from(checkboxHosts[0]?.shadowRoot?.querySelectorAll(CHECKBOX_SELECTOR) ?? [])];
    const checkbox = (checkboxes.length === 1 && isVisible(checkboxes[0]) ? checkboxes[0] : null) as HTMLInputElement;
    return privacyLink && termsLink && checkbox && !checkbox.disabled && checkbox.getAttribute("aria-disabled") !== "true" ? {
      privacy: privacyLink,
      terms: termsLink,
      checkbox
    } : null;
  };
  try {
    let controls = findAgreementControls();
    if (!controls) return false;
    if (acceptedCheckboxes.has(controls.checkbox) && (controls.checkbox as HTMLInputElement).checked) return true;
    if (!(await openPolicyLink(controls.privacy)) || (await settle(), !(controls = findAgreementControls()) || !(await openPolicyLink(controls.terms))) || (await settle(), !(controls = findAgreementControls()) || (controls.checkbox as HTMLInputElement).checked && ((controls.checkbox as HTMLInputElement).click(), await settle(), !(controls = findAgreementControls()) || (controls.checkbox as HTMLInputElement).checked)) || ((controls.checkbox as HTMLInputElement).click(), await settle(), !(controls = findAgreementControls()) || !(controls.checkbox as HTMLInputElement).checked || controls.checkbox.getAttribute("aria-checked") !== "true")) return false;
    acceptedCheckboxes.add(controls.checkbox);
    return true;
  } catch {
    return false;
  }
}
