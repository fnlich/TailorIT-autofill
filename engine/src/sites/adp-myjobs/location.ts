export function getAdpMyJobsAutofillLocation(autofillInfo) {
  return {
    country: (autofillInfo?.location?.country ?? "").trim(),
    state: (autofillInfo?.location?.state ?? "").trim()
  };
}
export function getAdpMyJobsCurrentLocationSelectValue(rule, answerValue, currentLocation) {
  const fieldName = rule?.$input?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() || "";
  return fieldName === "country" ? currentLocation.country ? [currentLocation.country] : undefined : fieldName === "state" ? currentLocation.state ? [currentLocation.state] : undefined : answerValue;
}
