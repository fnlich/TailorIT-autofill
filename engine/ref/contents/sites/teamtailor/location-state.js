var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readTeamtailorLocationState(locationInput) {
  let locationOwner = locationInput?.closest('[data-controller~="forms--inputs--location"]');
  if (!locationOwner) return { committed: false, reason: "location_owner_missing" };
  if (!locationInput.isConnected || locationInput.disabled) return { committed: false, reason: "location_control_unavailable" };
  if ("true" === locationInput.getAttribute("aria-invalid")) return { committed: false, reason: "location_invalid" };
  if (!locationInput.value?.trim()) return { committed: false, reason: "location_query_empty" };
  let spinnerIcon = locationOwner.querySelector('[data-forms--inputs--location-target="spinnerIcon"]');
  if (spinnerIcon && !spinnerIcon.classList.contains("hidden"))
    return { committed: false, reason: "location_details_pending" };
  let errorMessage = locationOwner.querySelector('[data-forms--inputs--location-target="errorMessage"]');
  if (errorMessage && "none" !== errorMessage.style.display) return { committed: false, reason: "location_details_error" };
  if (!locationOwner.querySelector('[data-forms--inputs--location-target="placeIdInput"]')?.value?.trim())
    return { committed: false, reason: "location_place_not_selected" };
  let checkIcon = locationOwner.querySelector('[data-forms--inputs--location-target="checkIcon"]');
  return !checkIcon || checkIcon.classList.contains("hidden")
    ? { committed: false, reason: "location_details_unconfirmed" }
    : locationOwner.querySelector('[data-forms--inputs--location-target="countryInput"]')?.value?.trim()
      && (locationOwner.querySelector('[data-forms--inputs--location-target="addressInput"]')?.value?.trim()
        || locationOwner.querySelector('[data-forms--inputs--location-target="cityInput"]')?.value?.trim())
      ? { committed: true, reason: "location_details_committed" }
      : { committed: false, reason: "location_details_incomplete" }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readTeamtailorLocationState",
    () => readTeamtailorLocationState
  )
