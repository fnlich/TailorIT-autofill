import { resolveAddressClientSearch } from "../address-client-search";
import { isSameStreetAddress } from "../adp-workforcenow/address";
import { STATE_MAP } from "../../constants/general";
import { PAYLOCITY_LOCATION_MAX_LENGTH } from "../../constants/sites/paylocity";
export { PAYLOCITY_LOCATION_MAX_LENGTH };
function pickRecordValue(record, keys) {
  for (const key of keys) {
    const rawValue = record[key];
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}
// 2026-12-16 (TailorIT, engine/README.md "Changes since v4.0"; the owner, on Paylocity's personal address, Address Line
// 1 empty and "Austin, TX" in Address Line 2: "my profile has Address1, and Address2 is empty ... Fix it", "You can
// refer this image and refer-source code"): the person's address as the filler's answers hold it. The street is the
// Address Line 1 answer; the city, state, postal code and country those of the address's other fields (keyed by their
// labels as Paylocity words them); the second line the Address Line 2 answer, which the worker gives only where the
// profile holds one.
export function getPaylocityAddressParts(street, record) {
  const answers = record && typeof record === "object" ? record : {};
  return {
    street: String(street ?? "").trim(),
    line2: pickRecordValue(answers, ["Address Line 2", "Address 2"]),
    city: pickRecordValue(answers, ["City", "city"]),
    state: pickRecordValue(answers, ["State", "Administrative Area", "Province", "state"]),
    zip: pickRecordValue(answers, ["Zip Code", "Postal Code", "Zip", "postCode"]),
    country: pickRecordValue(answers, ["Country", "country"])
  };
}
export function getPaylocityAddressOriginal(street, record) {
  if (!street.trim()) return "";
  const {
    city,
    state,
    zip,
    country
  } = getPaylocityAddressParts(street, record);
  return [street.trim(), city, [state, zip].filter(Boolean).join(" "), country].filter(Boolean).join(", ");
}
export async function resolvePaylocityAddress(originalAddress, handlers, address?: {
  street: string;
  city: string;
}) {
  return resolveAddressClientSearch(originalAddress, {
    source: "paylocity",
    maxQueryLength: PAYLOCITY_LOCATION_MAX_LENGTH,
    ...(address ? {
      address
    } : {})
  }, handlers);
}
function normalizeWords(text) {
  return String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const STATE_CODE_BY_NAME = new Map(Object.entries(STATE_MAP).map(([code, name]) => [normalizeWords(name), code]));
/** A US state's two-letter code from its code or its name ("TX", "Texas"); "" for any other text. */
function stateCodeOf(state) {
  const text = String(state ?? "").trim();
  if (/^[a-z]{2}$/i.test(text) && STATE_MAP[text.toUpperCase()]) return text.toUpperCase();
  return STATE_CODE_BY_NAME.get(normalizeWords(text)) ?? "";
}
/** A suggestion as Paylocity's list words it: "<street>, <city>, <ST> <zip>" (parsePaylocityAddressCandidate). */
const ADDRESS_CANDIDATE = /^(.+),\s*([^,]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/;
// 2026-12-16 (TailorIT, as above): whether a suggestion is the person's address, so the worker is offered only those
// (address-search-dom.ts readCurrent; ADP's lookup offers its own so since 2026-12-11, adp-workforcenow/address.ts
// matchesAdpNativeAddressOption): the same street (its house's number, the street in either form, the same unit or
// none, the profile's second line read as its unit), the same city, the same state and the same five-digit postal code,
// where the person's address names them. The reference's backend chose with an AI; the worker chooses by the words
// (src/background/engine/match.ts bestPlace), which on a street's list ("605 W 29th St", "605 W 29th 1/2 St") alone
// could choose a neighbour's.
export function matchesPaylocityAddressCandidate(text, target) {
  const match = ADDRESS_CANDIDATE.exec(String(text ?? "").trim());
  if (!match || !String(target?.street ?? "").trim()) return false;
  const [, streetPart, city, state, zip] = match;
  const targetStreet = [target.street, target.line2].map(part => String(part ?? "").trim()).filter(Boolean).join(" ");
  if (!isSameStreetAddress(targetStreet, streetPart.replace(/\s*,\s*/g, " "))) return false;
  const targetCity = normalizeWords(target.city);
  if (targetCity && normalizeWords(city) !== targetCity) return false;
  if (String(target.state ?? "").trim() && stateCodeOf(target.state) !== state) return false;
  const targetZip = String(target.zip ?? "").replace(/\D/g, "");
  if (targetZip.length >= 5 && zip.replace(/\D/g, "").slice(0, 5) !== targetZip.slice(0, 5)) return false;
  return !!(targetCity || targetZip.length >= 5);
}
const US_WORDS = ["us", "usa", "united", "states", "america", "of"];
// 2026-12-16 (TailorIT, as above): whether `value` names nothing but the person's home place, the words of its city, its
// state (by code or name), its postal code or its country ("Austin, TX", "Austin, Texas 78705"): a place Paylocity's
// résumé reading, or an application before, left in Address Line 2, never a second address line ("Unit 9", "Apt 2").
// False where the address names no city or state to compare with.
export function isPaylocityHomePlaceText(value, parts) {
  const words = normalizeWords(String(value ?? "").replace(/(\d{5})-\d{4}\b/g, "$1")).split(" ").filter(Boolean);
  const code = stateCodeOf(parts?.state);
  if (words.length === 0 || !normalizeWords(parts?.city) && !code) return false;
  const placeWords = new Set([parts?.city, parts?.state, code, code ? STATE_MAP[code] : "", parts?.country].flatMap(text => normalizeWords(text).split(" ")).filter(Boolean));
  const zip = String(parts?.zip ?? "").replace(/\D/g, "");
  if (zip.length >= 5) placeWords.add(zip.slice(0, 5));
  const country = normalizeWords(parts?.country);
  if (country === "" || country === "us" || country === "usa" || country.startsWith("united states")) for (const word of US_WORDS) placeWords.add(word);
  return words.every(word => placeWords.has(word));
}
