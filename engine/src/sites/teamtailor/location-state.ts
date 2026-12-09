export function readTeamtailorLocationState(locationInput) {
  const locationOwner = locationInput?.closest('[data-controller~="forms--inputs--location"]');
  if (!locationOwner) return {
    committed: false,
    reason: "location_owner_missing"
  };
  if (!locationInput.isConnected || locationInput.disabled) return {
    committed: false,
    reason: "location_control_unavailable"
  };
  if (locationInput.getAttribute("aria-invalid") === "true") return {
    committed: false,
    reason: "location_invalid"
  };
  if (!locationInput.value?.trim()) return {
    committed: false,
    reason: "location_query_empty"
  };
  const spinnerIcon = locationOwner.querySelector('[data-forms--inputs--location-target="spinnerIcon"]');
  if (spinnerIcon && !spinnerIcon.classList.contains("hidden")) return {
    committed: false,
    reason: "location_details_pending"
  };
  const errorMessage = locationOwner.querySelector('[data-forms--inputs--location-target="errorMessage"]');
  if (errorMessage && errorMessage.style.display !== "none") return {
    committed: false,
    reason: "location_details_error"
  };
  if (!locationOwner.querySelector('[data-forms--inputs--location-target="placeIdInput"]')?.value?.trim()) return {
    committed: false,
    reason: "location_place_not_selected"
  };
  const checkIcon = locationOwner.querySelector('[data-forms--inputs--location-target="checkIcon"]');
  return !checkIcon || checkIcon.classList.contains("hidden") ? {
    committed: false,
    reason: "location_details_unconfirmed"
  } : locationOwner.querySelector('[data-forms--inputs--location-target="countryInput"]')?.value?.trim() && (locationOwner.querySelector('[data-forms--inputs--location-target="addressInput"]')?.value?.trim() || locationOwner.querySelector('[data-forms--inputs--location-target="cityInput"]')?.value?.trim()) ? {
    committed: true,
    reason: "location_details_committed"
  } : {
    committed: false,
    reason: "location_details_incomplete"
  };
}
