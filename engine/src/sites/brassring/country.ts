import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
export async function runBrassringCountryPrefill(adapter) {
  let country = null;
  try {
    const autofillInfo = await adapter.fetchAutofillInfo();
    country = resolveAutofillCountry(autofillInfo?.location?.country);
    const committed = await adapter.fillCountry(country);
    if (!committed) return {
      country,
      committed: false,
      dependentSettled: false
    };
    const dependentSettled = await adapter.waitForDependentFields().catch(() => false);
    return {
      country,
      committed: true,
      dependentSettled
    };
  } catch {
    return {
      country,
      committed: false,
      dependentSettled: false
    };
  }
}
