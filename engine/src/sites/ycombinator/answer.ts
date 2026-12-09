function resolveUkDialCodeOption(dialCode, options) {
  return dialCode === "+44" ? options?.find(option => option.trim().toLowerCase().startsWith("united kingdom +44")) ?? "United Kingdom +44" : (options?.length, null);
}
export function formatPhoneCountryCodeValue(value, options) {
  const trimmedValue = String(value ?? "").trim();
  if (!trimmedValue) return "";
  const plusDialMatch = trimmedValue.match(/\+\s*(\d{1,4})(?!\d)/);
  if (plusDialMatch && !/[A-Za-z]/.test(trimmedValue)) {
    const plusDialCode = `+${plusDialMatch[1]}`;
    return resolveUkDialCodeOption(plusDialCode, options) ?? plusDialCode;
  }
  const digitsOnly = trimmedValue.replace(/[\s()-]/g, "");
  if (/^\d{1,4}$/.test(digitsOnly)) {
    const bareDialCode = `+${digitsOnly}`;
    return resolveUkDialCodeOption(bareDialCode, options) ?? bareDialCode;
  }
  const trailingDigitsMatch = trimmedValue.match(/(?:^|\D)(\d{1,4})\s*$/);
  return trailingDigitsMatch && /[A-Za-z]/.test(trimmedValue) ? trimmedValue.replace(/\+\s*(\d{1,4})(?!\d)/g, "+$1") : trimmedValue;
}
export function formatPhoneNumber(phone) {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+1") && digits.length === 11) {
    const usAreaCode = digits.substring(1, 4);
    const usPrefix = digits.substring(4, 7);
    const usLineNumber = digits.substring(7, 11);
    return `(${usAreaCode}) ${usPrefix}-${usLineNumber}`;
  }
  if (digits.length === 10) {
    const areaCode = digits.substring(0, 3);
    const prefix = digits.substring(3, 6);
    const lineNumber = digits.substring(6, 10);
    return `(${areaCode}) ${prefix}-${lineNumber}`;
  }
  return phone;
}
export const formatPhoneCountryCodeValueForTests = formatPhoneCountryCodeValue;
