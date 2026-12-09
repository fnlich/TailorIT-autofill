export function formatPhoneNumber(phone) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? {
    originalPhone: phone,
    areaCode: "+1",
    phoneWithoutAreaCode: digits
  } : digits.length === 11 ? {
    originalPhone: phone,
    areaCode: "+".concat(digits.charAt(0)),
    phoneWithoutAreaCode: digits.substring(1)
  } : {
    originalPhone: phone,
    areaCode: "",
    phoneWithoutAreaCode: digits || phone
  };
}
export function parsePhonePrefix(phone) {
  const trimmedPhone = (phone || "").trim();
  const parenthesizedMatch = trimmedPhone.match(/^\(\+?(\d{1,4})\)(.*)$/);
  if (parenthesizedMatch) return {
    dialCode: parenthesizedMatch[1],
    nationalNumber: parenthesizedMatch[2].replace(/\D/g, "")
  };
  const plusPrefixMatch = trimmedPhone.match(/^\+(\d{1,4})[\s\-.]+(.*)$/);
  return plusPrefixMatch ? {
    dialCode: plusPrefixMatch[1],
    nationalNumber: plusPrefixMatch[2].replace(/\D/g, "")
  } : {
    dialCode: "",
    nationalNumber: trimmedPhone.replace(/\D/g, "")
  };
}
export function formatPhoneNumberWithHyphens(phone) {
  const {
    originalPhone,
    areaCode,
    phoneWithoutAreaCode
  } = formatPhoneNumber(phone);
  const areaCodeDigits = areaCode.replace(/\D/g, "");
  const localDigits = phoneWithoutAreaCode.replace(/\D/g, "");
  const fullDigits = `${areaCodeDigits}${localDigits}`.trim();
  return fullDigits ? fullDigits.length === 11 && fullDigits.startsWith("1") ? `${fullDigits[0]}-${fullDigits.slice(1, 4)}-${fullDigits.slice(4, 7)}-${fullDigits.slice(7)}` : fullDigits : originalPhone;
}
