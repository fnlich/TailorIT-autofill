import { readTeamtailorLocationState } from "./location-state";
import { isTeamtailorLocationMatch } from "./location-match";
import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { LOCATION_OWNER_SELECTOR } from "../../constants/sites/teamtailor";
const locationTargetSelector = targetName => `[data-forms--inputs--location-target="${targetName}"]`;
const normalizeLocationText = text => text.trim().replace(/\s+/g, " ").toLocaleLowerCase();
export function isTeamtailorLocationInput(input) {
  return input.matches(locationTargetSelector("input")) && !!input.closest(LOCATION_OWNER_SELECTOR);
}
export function readTeamtailorLocationValue(input) {
  return readTeamtailorLocationState(input).committed ? input.value.trim() : "";
}
export function findTeamtailorLocationOption(options, location) {
  const matchingOptions = options.filter(option => !option.disabled && option.getAttribute("aria-disabled") !== "true" && !!option.dataset.placeId && isTeamtailorLocationMatch(location, option.dataset.description || ""));
  return matchingOptions.length === 1 ? matchingOptions[0] : null;
}
export async function fillTeamtailorLocation(input, location) {
  checkpoint();
  const locationOwner = input.closest(LOCATION_OWNER_SELECTOR);
  if (!locationOwner || !isTeamtailorLocationInput(input) || !location.trim() || !input.isConnected || input.disabled || input.readOnly) return false;
  if (isTeamtailorLocationMatch(location, readTeamtailorLocationValue(input))) return true;
  input.focus();
  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!nativeValueSetter) return false;
  nativeValueSetter.call(input, location.trim());
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  let selectedPlaceId = "";
  for (let elapsed = 0; elapsed < 5000; elapsed += 100) {
    await delay(100);
    if (!input.isConnected || input.disabled || normalizeLocationText(input.value) !== normalizeLocationText(location)) return false;
    const suggestionsList = locationOwner.querySelector(locationTargetSelector("suggestionsList"));
    if (!suggestionsList || suggestionsList.getAttribute("aria-hidden") !== "false") continue;
    const spinnerIcon = locationOwner.querySelector(locationTargetSelector("spinnerIcon"));
    if (spinnerIcon && !spinnerIcon.classList.contains("hidden")) continue;
    const options = Array.from(suggestionsList.querySelectorAll('button[role="option"][data-place-id]'));
    const matchedOption = findTeamtailorLocationOption(options, location);
    if (matchedOption) {
      selectedPlaceId = matchedOption.dataset.placeId || "";
      matchedOption.click();
      break;
    }
    const noResultsMessage = locationOwner.querySelector(locationTargetSelector("noResultsMessage"));
    if (noResultsMessage?.getAttribute("aria-hidden") === "false") return false;
  }
  if (!selectedPlaceId) return false;
  for (let waited = 0; waited < 5000; waited += 100) {
    await delay(100);
    const placeIdInput = locationOwner.querySelector(locationTargetSelector("placeIdInput"));
    if (placeIdInput?.value === selectedPlaceId && readTeamtailorLocationValue(input)) {
      input.blur();
      await delay(250);
      return placeIdInput.value === selectedPlaceId && !!readTeamtailorLocationValue(input);
    }
  }
  return false;
}
