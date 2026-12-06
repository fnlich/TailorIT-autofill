var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "acceptDayforceRegistrationAgreements",
    () => acceptDayforceRegistrationAgreements
  );
var _messaging = require("@plasmohq/messaging"),
  _auth = require("./auth"),
  _policyLink = require("./policy-link");
let DAYFORCE_AGREEMENT_CHECKBOX_LABEL = "I agree to Dayforce's Global Privacy Statement and to the Terms of Use, I clicked the links above and reviewed these documents.",
  acceptedCheckboxes = new WeakSet;
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]')
    && element.getClientRects().length > 0
    && "hidden" !== window.getComputedStyle(element).visibility
}
async function acceptDayforceRegistrationAgreements({
  root: root = document,
  url: url,
  isVisible: isVisible = isElementVisible,
  openPolicyLink: openPolicyLink = link => (0, _policyLink.openDayforcePolicyLink)(
    link,
    policyUrl => (0, _messaging.sendToBackground)({ name: "openDayforcePolicyTab", body: { url: policyUrl } })
  ),
  settle: settle = () => new Promise(resolve => setTimeout(resolve, 100))
} = {}) {
  if ("register" !== (0, _auth.getDayforceAuthPageMode)(url)) return false;
  let findAgreementControls = () => {
    let mains = Array.from(root.querySelectorAll("main"));
    if (1 !== mains.length || !isVisible(mains[0])) return null;
    let queryUniqueVisible = selector => {
        let matches = Array.from(mains[0].querySelectorAll(selector));
        return 1 === matches.length && isVisible(matches[0]) ? matches[0] : null
      },
      privacyLink = queryUniqueVisible('a[href="https://www.dayforce.com/privacy"][target="_blank"]'),
      termsLink = queryUniqueVisible('a[href="https://www.dayforce.com/terms"][target="_blank"]'),
      checkboxSelector = `input[type="checkbox"][role="checkbox"][aria-label="${DAYFORCE_AGREEMENT_CHECKBOX_LABEL}"]`,
      checkboxHosts = Array.from(mains[0].querySelectorAll(`evr-checkbox[arialabelcheckbox="${DAYFORCE_AGREEMENT_CHECKBOX_LABEL}"]`));
    if (checkboxHosts.length > 1 || 1 === checkboxHosts.length && !isVisible(checkboxHosts[0])) return null;
    let checkboxes = [
        ...Array.from(mains[0].querySelectorAll(checkboxSelector)),
        ...Array.from(checkboxHosts[0]?.shadowRoot?.querySelectorAll(checkboxSelector) ?? [])
      ],
      checkbox = 1 === checkboxes.length && isVisible(checkboxes[0]) ? checkboxes[0] : null;
    return privacyLink && termsLink && checkbox && !checkbox.disabled && "true" !== checkbox.getAttribute("aria-disabled")
      ? { privacy: privacyLink, terms: termsLink, checkbox: checkbox }
      : null
  };
  try {
    let controls = findAgreementControls();
    if (!controls) return false;
    if (acceptedCheckboxes.has(controls.checkbox) && controls.checkbox.checked) return true;
    if (!await openPolicyLink(controls.privacy)
      || (await settle(),
        !(controls = findAgreementControls()) || !await openPolicyLink(controls.terms))
      || (await settle(),
        !(controls = findAgreementControls())
          || controls.checkbox.checked
            && (controls.checkbox.click(),
              await settle(),
              !(controls = findAgreementControls()) || controls.checkbox.checked))
      || (controls.checkbox.click(),
        await settle(),
        !(controls = findAgreementControls())
          || !controls.checkbox.checked
          || "true" !== controls.checkbox.getAttribute("aria-checked")))
      return false;
    return acceptedCheckboxes.add(controls.checkbox), true
  } catch {
    return false
  }
}
