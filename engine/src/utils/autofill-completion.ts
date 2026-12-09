export function isSuccessfulAutofillCompletion(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const completion = value;
  return Array.isArray(completion.fieldRequiredStatus) && Array.isArray(completion.filledFields) && Array.isArray(completion.missingFields);
}
