var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTeamtailorLocationInput", () => isTeamtailorLocationInput),
  parcelHelpers.export(
    exports,
    "readTeamtailorLocationValue",
    () => readTeamtailorLocationValue
  ),
  parcelHelpers.export(
    exports,
    "findTeamtailorLocationOption",
    () => findTeamtailorLocationOption
  ),
  parcelHelpers.export(exports, "fillTeamtailorLocation", () => fillTeamtailorLocation);
var _locationState = require("./location-state.mjs"),
  _locationMatch = require("./location-match.mjs"),
  _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay");
let LOCATION_OWNER_SELECTOR = '[data-controller~="forms--inputs--location"]',
  locationTargetSelector = targetName => `[data-forms--inputs--location-target="${targetName}"]`,
  normalizeLocationText = text => text.trim().replace(/\s+/g, " ").toLocaleLowerCase();
function isTeamtailorLocationInput(input) {
  return input.matches(locationTargetSelector("input")) && !!input.closest(LOCATION_OWNER_SELECTOR)
}
function readTeamtailorLocationValue(input) {
  return (0, _locationState.readTeamtailorLocationState)(input).committed ? input.value.trim() : ""
}
function findTeamtailorLocationOption(options, location) {
  let matchingOptions = options.filter(option => !option.disabled
    && "true" !== option.getAttribute("aria-disabled")
    && !!option.dataset.placeId
    && (0, _locationMatch.isTeamtailorLocationMatch)(location, option.dataset.description || ""));
  return 1 === matchingOptions.length ? matchingOptions[0] : null
}
async function fillTeamtailorLocation(input, location) {
  (0, _cancellation.checkpoint)();
  let locationOwner = input.closest(LOCATION_OWNER_SELECTOR);
  if (!locationOwner
    || !isTeamtailorLocationInput(input)
    || !location.trim()
    || !input.isConnected
    || input.disabled
    || input.readOnly) return false;
  if ((0, _locationMatch.isTeamtailorLocationMatch)(location, readTeamtailorLocationValue(input))) return true;
  input.focus();
  let nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!nativeValueSetter) return false;
  nativeValueSetter.call(input, location.trim()),
    input.dispatchEvent(new Event("input", { bubbles: true }));
  let selectedPlaceId = "";
  for (let elapsed = 0; elapsed < 5e3; elapsed += 100) {
    if (await (0, _delay.delay)(100),
      !input.isConnected || input.disabled || normalizeLocationText(input.value) !== normalizeLocationText(location)) return false;
    let suggestionsList = locationOwner.querySelector(locationTargetSelector("suggestionsList"));
    if (!suggestionsList || "false" !== suggestionsList.getAttribute("aria-hidden")) continue;
    let spinnerIcon = locationOwner.querySelector(locationTargetSelector("spinnerIcon"));
    if (spinnerIcon && !spinnerIcon.classList.contains("hidden")) continue;
    let options = Array.from(suggestionsList.querySelectorAll('button[role="option"][data-place-id]')),
      matchedOption = findTeamtailorLocationOption(options, location);
    if (matchedOption) {
      selectedPlaceId = matchedOption.dataset.placeId || "",
        matchedOption.click();
      break
    }
    let noResultsMessage = locationOwner.querySelector(locationTargetSelector("noResultsMessage"));
    if (noResultsMessage?.getAttribute("aria-hidden") === "false") return false
  }
  if (!selectedPlaceId) return false;
  for (let waited = 0; waited < 5e3; waited += 100) {
    await (0, _delay.delay)(100);
    let placeIdInput = locationOwner.querySelector(locationTargetSelector("placeIdInput"));
    if (placeIdInput?.value === selectedPlaceId && readTeamtailorLocationValue(input)) return input.blur(),
      await (0, _delay.delay)(250),
      placeIdInput.value === selectedPlaceId && !!readTeamtailorLocationValue(input)
  }
  return false
}
