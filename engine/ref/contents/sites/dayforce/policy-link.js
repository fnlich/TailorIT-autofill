var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function openDayforcePolicyLink(link, openPolicyUrl) {
  if (!link.isConnected || !["https://www.dayforce.com/privacy", "https://www.dayforce.com/terms"].includes(link.href))
    return false;
  let preventNavigation = event => event.preventDefault();
  try {
    let response = await openPolicyUrl(link.href);
    if (!response?.ok || !link.isConnected) return false;
    return link.addEventListener("click", preventNavigation, { capture: true }),
      link.click(),
      true
  } catch {
    return false
  } finally {
    link.removeEventListener("click", preventNavigation, { capture: true })
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "openDayforcePolicyLink", () => openDayforcePolicyLink)
