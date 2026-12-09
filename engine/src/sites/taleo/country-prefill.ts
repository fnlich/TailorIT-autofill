import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { RESIDENCE_COUNTRY_ID_SUFFIX } from "../../constants/sites/taleo";
const pendingStateByDocument = new WeakMap();
function isOptionEnabled(option) {
  return !option.disabled && !option.closest?.("optgroup[disabled]");
}
function hasSelectableStateOptions(stateSelect) {
  return !!stateSelect && !stateSelect.disabled && Array.from(stateSelect.options).some(option => isOptionEnabled(option) && !!option.value && !/^-\d+$/.test(option.value) && !/^(not specified|select( one)?|please select)$/i.test((option.textContent || "").trim()));
}
export function getTaleoResidenceCountry(root = document) {
  return Array.from(root.querySelectorAll<HTMLSelectElement>(`select[id$="${RESIDENCE_COUNTRY_ID_SUFFIX}"]`)).find(select => !select.disabled && select.getClientRects().length > 0) || null;
}
function normalizeCountryName(name) {
  const normalizedName = name.trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
  return ["us", "usa", "united states", "united states of america"].includes(normalizedName) ? "united states" : ["ca", "can", "canada"].includes(normalizedName) ? "canada" : normalizedName;
}
export async function prefillTaleoResidenceCountry(country, options: Record<string, any> = {}) {
  const targetDocument = options.document || document;
  const countrySelect = getTaleoResidenceCountry(targetDocument) as HTMLSelectElement;
  const buildResult = status => {
    console.info("[Taleo][Country] prefill", {
      status,
      hasControl: !!countrySelect
    });
    return {
      status,
      ...(countrySelect ? {
        countryId: countrySelect.id,
        selectedValue: countrySelect.value
      } : {})
    };
  };
  const resolvedCountry = resolveAutofillCountry(country);
  if (!countrySelect) return buildResult("missing-control");
  const matchingOptions = Array.from(countrySelect.options).filter(option => isOptionEnabled(option) && !!option.value && normalizeCountryName(option.textContent || "") === normalizeCountryName(resolvedCountry));
  if (matchingOptions.length !== 1) return buildResult("no-match");
  const targetOption = matchingOptions[0];
  const stateSelectId = countrySelect.id.replace(/-0$/, "-1");
  const getStateSelect = () => targetDocument.getElementById(stateSelectId);
  const getSelectSignature = select => JSON.stringify(select ? [select.disabled, ...Array.from(select.options).map(option => [option.value, option.textContent, option.disabled, !!option.closest?.("optgroup[disabled]")])] : []);
  let pendingByCountryId = pendingStateByDocument.get(targetDocument);
  if (!pendingByCountryId) {
    pendingByCountryId = new Map();
    pendingStateByDocument.set(targetDocument, pendingByCountryId);
  }
  let pendingState = pendingByCountryId.get(countrySelect.id);
  const isAlreadySelected = countrySelect.value === targetOption.value;
  if (pendingState?.targetValue !== targetOption.value) {
    pendingByCountryId.delete(countrySelect.id);
    pendingState = undefined;
  }
  const initialStateSelect = getStateSelect();
  if (isAlreadySelected && !pendingState && (!initialStateSelect || hasSelectableStateOptions(initialStateSelect))) return buildResult("unchanged");
  if (!isAlreadySelected && (checkpoint(), pendingState = {
    targetValue: targetOption.value,
    initialState: initialStateSelect,
    initialSignature: getSelectSignature(initialStateSelect)
  }, pendingByCountryId.set(countrySelect.id, pendingState), countrySelect.value = targetOption.value, countrySelect.dispatchEvent(new Event("input", {
    bubbles: true
  })), countrySelect.dispatchEvent(new Event("change", {
    bubbles: true
  })), countrySelect.value !== targetOption.value)) return buildResult("selection-failed");
  if (pendingState && !pendingState.initialState) {
    pendingByCountryId.delete(countrySelect.id);
    return buildResult("ready");
  }
  const deadline = Date.now() + (options.timeoutMs ?? 5000);
  let lastSignature = "";
  let lastStateSelect = null;
  let stableSince = Date.now();
  while (Date.now() < deadline) {
    const stateSelect = getStateSelect();
    const signature = getSelectSignature(stateSelect);
    const hasStateChanged = stateSelect && (!pendingState || stateSelect !== pendingState.initialState || signature !== pendingState.initialSignature);
    const hasOptions = hasSelectableStateOptions(stateSelect);
    if (hasStateChanged && hasOptions) {
      if (stateSelect !== lastStateSelect || signature !== lastSignature) stableSince = Date.now();
      if (Date.now() - stableSince >= (options.stableMs ?? 300)) {
        console.info("[Taleo][Country] state-options-ready", {
          optionCount: stateSelect.options.length,
          disabled: stateSelect.disabled
        });
        const currentCountrySelect = targetDocument.getElementById(countrySelect.id);
        if (currentCountrySelect?.value !== targetOption.value) return buildResult("selection-failed");
        pendingByCountryId.delete(countrySelect.id);
        return buildResult("ready");
      }
    } else stableSince = Date.now();
    lastStateSelect = stateSelect;
    lastSignature = signature;
    await cancellableDelay(options.pollMs ?? 50);
  }
  return buildResult("state-timeout");
}
