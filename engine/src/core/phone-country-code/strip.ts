import { getDialCodeDigits } from "./parse";
export function stripDialCodePrefix(value, countryCode) {
  const text = String(value ?? "");
  const dialDigits = getDialCodeDigits(countryCode);
  if (!dialDigits || !text) return text;
  const digitPattern = dialDigits.split("").join("\\s*");
  const prefixRegex = RegExp(`^\\s*(?:\\(\\s*\\+?\\s*${digitPattern}\\s*\\)|\\+\\s*${digitPattern})[\\s.\\-]*`);
  return prefixRegex.test(text) ? text.replace(prefixRegex, "").trim() : text;
}
