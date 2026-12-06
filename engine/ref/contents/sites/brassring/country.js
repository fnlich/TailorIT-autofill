var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "runBrassringCountryPrefill", () => runBrassringCountryPrefill);
var _autofillCountry = require("~contents/shared/autofill-country");
async function runBrassringCountryPrefill(adapter) {
  let country = null;
  try {
    let autofillInfo = await adapter.fetchAutofillInfo();
    country = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country);
    let committed = await adapter.fillCountry(country);
    if (!committed) return { country: country, committed: false, dependentSettled: false };
    let dependentSettled = await adapter.waitForDependentFields().catch(() => false);
    return { country: country, committed: true, dependentSettled: dependentSettled }
  } catch {
    return { country: country, committed: false, dependentSettled: false }
  }
}
