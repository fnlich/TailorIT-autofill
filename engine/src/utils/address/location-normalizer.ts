import { US_REGIONS, CA_REGIONS, GB_REGIONS, ALL_REGIONS } from "../../constants/utils";
const normalizeText = text => text.trim().toLowerCase().replace(/\s+/g, " ");
const resolveCountryCode = country => {
  const normalizedCountry = normalizeText(country ?? "");
  return ["us", "usa", "united states", "united states of america"].includes(normalizedCountry) ? "US" : ["ca", "canada"].includes(normalizedCountry) ? "CA" : ["gb", "uk", "united kingdom", "great britain"].includes(normalizedCountry) ? "GB" : "";
};
const getRegionsForCountry = country => {
  const countryCode = resolveCountryCode(country);
  return countryCode === "US" ? US_REGIONS : countryCode === "CA" ? CA_REGIONS : countryCode === "GB" ? GB_REGIONS : ALL_REGIONS;
};
export const resolveRegionCode = (regionInput, regions = ALL_REGIONS) => {
  const trimmedInput = (regionInput ?? "").trim();
  if (!trimmedInput) return "";
  const upperInput = trimmedInput.toUpperCase();
  const codeMatch = regions.find(region => region.code.toUpperCase() === upperInput);
  if (codeMatch) return codeMatch.code;
  const normalizedInput = normalizeText(trimmedInput);
  const nameMatch = regions.find(region => normalizeText(region.name) === normalizedInput);
  return nameMatch?.code ?? "";
};
export const normalizeRegionInput = (regionInput, regions = ALL_REGIONS) => {
  const trimmedInput = (regionInput ?? "").trim();
  if (!trimmedInput) return "";
  const regionCode = resolveRegionCode(trimmedInput, regions);
  return regions.find(region => region.code === regionCode)?.name ?? trimmedInput;
};
export const normalizeAutofillLocation = ({
  country,
  state,
  city
}) => {
  const trimmedCountry = (country ?? "").trim();
  const regions = getRegionsForCountry(trimmedCountry);
  const normalizedState = normalizeRegionInput(state, regions);
  const trimmedCity = (city ?? "").trim();
  return {
    country: trimmedCountry,
    state: normalizedState,
    city: trimmedCity
  };
};
