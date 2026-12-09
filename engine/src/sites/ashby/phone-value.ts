export function resolveAshbyPhoneValue(phone) {
  const trimmedPhone = String(phone ?? "").trim();
  const nationalPart = trimmedPhone.match(/^(?:\+1|\(\+1\))([\d ().-]+)$/)?.[1];
  const nationalDigits = nationalPart?.replace(/\D/g, "");
  return nationalDigits?.length === 10 ? nationalDigits : trimmedPhone;
}
