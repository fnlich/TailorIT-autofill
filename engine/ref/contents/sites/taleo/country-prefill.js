var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getTaleoResidenceCountry", () => getTaleoResidenceCountry),
  parcelHelpers.export(
    exports,
    "prefillTaleoResidenceCountry",
    () => prefillTaleoResidenceCountry
  );
var _cancellation = require("../../methods/cancellation"),
  _autofillCountry = require("~contents/shared/autofill-country");
let pendingStateByDocument = new WeakMap;
function isOptionEnabled(option) {
  return !option.disabled && !option.closest?.("optgroup[disabled]")
}
function hasSelectableStateOptions(stateSelect) {
  return !!stateSelect
    && !stateSelect.disabled
    && Array.from(stateSelect.options)
      .some(option => isOptionEnabled(option)
        && !!option.value
        && !/^-\d+$/.test(option.value)
        && !/^(not specified|select( one)?|please select)$/i.test((option.textContent || "").trim()))
}
let RESIDENCE_COUNTRY_ID_SUFFIX = "dv_cs_candidate_personal_info_ResidenceLocation-0";
function getTaleoResidenceCountry(root = document) {
  return Array.from(root.querySelectorAll(`select[id$="${RESIDENCE_COUNTRY_ID_SUFFIX}"]`))
      .find(select => !select.disabled && select.getClientRects().length > 0)
    || null
}
function normalizeCountryName(name) {
  let normalizedName = name.trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
  return ["us", "usa", "united states", "united states of america"].includes(normalizedName)
    ? "united states"
    : ["ca", "can", "canada"].includes(normalizedName) ? "canada" : normalizedName
}
async function prefillTaleoResidenceCountry(country, options = {}) {
  let targetDocument = options.document || document,
    countrySelect = getTaleoResidenceCountry(targetDocument),
    buildResult = status => (console.info("[Taleo][Country] prefill", { status: status, hasControl: !!countrySelect }),
      {
        status: status,
        ...countrySelect ? { countryId: countrySelect.id, selectedValue: countrySelect.value } : {}
      }),
    resolvedCountry = (0, _autofillCountry.resolveAutofillCountry)(country);
  if (!countrySelect) return buildResult("missing-control");
  let matchingOptions = Array.from(countrySelect.options)
    .filter(option => isOptionEnabled(option)
      && !!option.value
      && normalizeCountryName(option.textContent || "") === normalizeCountryName(resolvedCountry));
  if (1 !== matchingOptions.length) return buildResult("no-match");
  let targetOption = matchingOptions[0],
    stateSelectId = countrySelect.id.replace(/-0$/, "-1"),
    getStateSelect = () => targetDocument.getElementById(stateSelectId),
    getSelectSignature = select => JSON.stringify(select
      ? [
        select.disabled,
        ...Array.from(select.options)
          .map(option => [option.value, option.textContent, option.disabled, !!option.closest?.("optgroup[disabled]")])
      ]
      : []),
    pendingByCountryId = pendingStateByDocument.get(targetDocument);
  pendingByCountryId || (pendingByCountryId = new Map,
    pendingStateByDocument.set(targetDocument, pendingByCountryId));
  let pendingState = pendingByCountryId.get(countrySelect.id),
    isAlreadySelected = countrySelect.value === targetOption.value;
  pendingState?.targetValue !== targetOption.value
    && (pendingByCountryId.delete(countrySelect.id),
      pendingState = undefined);
  let initialStateSelect = getStateSelect();
  if (isAlreadySelected && !pendingState && (!initialStateSelect || hasSelectableStateOptions(initialStateSelect))) return buildResult("unchanged");
  if (!isAlreadySelected
    && ((0, _cancellation.checkpoint)(),
      pendingState = {
        targetValue: targetOption.value,
        initialState: initialStateSelect,
        initialSignature: getSelectSignature(initialStateSelect)
      },
      pendingByCountryId.set(countrySelect.id, pendingState),
      countrySelect.value = targetOption.value,
      countrySelect.dispatchEvent(new Event("input", { bubbles: true })),
      countrySelect.dispatchEvent(new Event("change", { bubbles: true })),
      countrySelect.value !== targetOption.value))
    return buildResult("selection-failed");
  if (pendingState && !pendingState.initialState) return pendingByCountryId.delete(countrySelect.id),
    buildResult("ready");
  let deadline = Date.now() + (options.timeoutMs ?? 5e3),
    lastSignature = "",
    lastStateSelect = null,
    stableSince = Date.now();
  for (; Date.now() < deadline;) {
    let stateSelect = getStateSelect(),
      signature = getSelectSignature(stateSelect),
      hasStateChanged = stateSelect
        && (!pendingState || stateSelect !== pendingState.initialState || signature !== pendingState.initialSignature),
      hasOptions = hasSelectableStateOptions(stateSelect);
    if (hasStateChanged && hasOptions) {
      if ((stateSelect !== lastStateSelect || signature !== lastSignature) && (stableSince = Date.now()),
        Date.now() - stableSince >= (options.stableMs ?? 300)) {
        console.info(
          "[Taleo][Country] state-options-ready",
          { optionCount: stateSelect.options.length, disabled: stateSelect.disabled }
        );
        let currentCountrySelect = targetDocument.getElementById(countrySelect.id);
        if (currentCountrySelect?.value !== targetOption.value) return buildResult("selection-failed");
        return pendingByCountryId.delete(countrySelect.id),
          buildResult("ready")
      }
    } else stableSince = Date.now();
    lastStateSelect = stateSelect,
      lastSignature = signature,
      await (0, _cancellation.cancellableDelay)(options.pollMs ?? 50)
  }
  return buildResult("state-timeout")
}
