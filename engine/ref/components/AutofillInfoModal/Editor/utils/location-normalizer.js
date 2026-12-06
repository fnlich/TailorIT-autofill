var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveRegionCode", () => resolveRegionCode),
  parcelHelpers.export(exports, "normalizeRegionInput", () => normalizeRegionInput),
  parcelHelpers.export(exports, "normalizeAutofillLocation", () => normalizeAutofillLocation);
let US_REGIONS = [
    { code: "AL", name: "Alabama" },
    { code: "AK", name: "Alaska" },
    { code: "AZ", name: "Arizona" },
    { code: "AR", name: "Arkansas" },
    { code: "AS", name: "American Samoa" },
    { code: "CA", name: "California" },
    { code: "CO", name: "Colorado" },
    { code: "CT", name: "Connecticut" },
    { code: "DE", name: "Delaware" },
    { code: "DC", name: "District of Columbia" },
    { code: "FL", name: "Florida" },
    { code: "GA", name: "Georgia" },
    { code: "GU", name: "Guam" },
    { code: "HI", name: "Hawaii" },
    { code: "ID", name: "Idaho" },
    { code: "IL", name: "Illinois" },
    { code: "IN", name: "Indiana" },
    { code: "IA", name: "Iowa" },
    { code: "KS", name: "Kansas" },
    { code: "KY", name: "Kentucky" },
    { code: "LA", name: "Louisiana" },
    { code: "ME", name: "Maine" },
    { code: "MD", name: "Maryland" },
    { code: "MA", name: "Massachusetts" },
    { code: "MI", name: "Michigan" },
    { code: "MN", name: "Minnesota" },
    { code: "MS", name: "Mississippi" },
    { code: "MO", name: "Missouri" },
    { code: "MP", name: "Northern Mariana Islands" },
    { code: "MT", name: "Montana" },
    { code: "NE", name: "Nebraska" },
    { code: "NV", name: "Nevada" },
    { code: "NH", name: "New Hampshire" },
    { code: "NJ", name: "New Jersey" },
    { code: "NM", name: "New Mexico" },
    { code: "NY", name: "New York" },
    { code: "NC", name: "North Carolina" },
    { code: "ND", name: "North Dakota" },
    { code: "OH", name: "Ohio" },
    { code: "OK", name: "Oklahoma" },
    { code: "OR", name: "Oregon" },
    { code: "PA", name: "Pennsylvania" },
    { code: "PR", name: "Puerto Rico" },
    { code: "RI", name: "Rhode Island" },
    { code: "SC", name: "South Carolina" },
    { code: "SD", name: "South Dakota" },
    { code: "TN", name: "Tennessee" },
    { code: "TX", name: "Texas" },
    { code: "UT", name: "Utah" },
    { code: "VT", name: "Vermont" },
    { code: "VA", name: "Virginia" },
    { code: "VI", name: "Virgin Islands U.S." },
    { code: "WA", name: "Washington" },
    { code: "WV", name: "West Virginia" },
    { code: "WI", name: "Wisconsin" },
    { code: "WY", name: "Wyoming" }
  ],
  CA_REGIONS = [
    { code: "AB", name: "Alberta" },
    { code: "BC", name: "British Columbia" },
    { code: "MB", name: "Manitoba" },
    { code: "NB", name: "New Brunswick" },
    { code: "NL", name: "Newfoundland and Labrador" },
    { code: "NS", name: "Nova Scotia" },
    { code: "NT", name: "Northwest Territories" },
    { code: "NU", name: "Nunavut" },
    { code: "ON", name: "Ontario" },
    { code: "PE", name: "Prince Edward Island" },
    { code: "QC", name: "Quebec" },
    { code: "SK", name: "Saskatchewan" },
    { code: "YT", name: "Yukon" }
  ],
  GB_REGIONS = [
    { code: "ENG", name: "England" },
    { code: "SCT", name: "Scotland" },
    { code: "WLS", name: "Wales" },
    { code: "NIR", name: "Northern Ireland" }
  ],
  ALL_REGIONS = [...US_REGIONS, ...CA_REGIONS, ...GB_REGIONS],
  normalizeText = text => text.trim().toLowerCase().replace(/\s+/g, " "),
  resolveCountryCode = country => {
    let normalizedCountry = normalizeText(country ?? "");
    return ["us", "usa", "united states", "united states of america"].includes(normalizedCountry)
      ? "US"
      : ["ca", "canada"].includes(normalizedCountry)
        ? "CA"
        : ["gb", "uk", "united kingdom", "great britain"].includes(normalizedCountry) ? "GB" : ""
  },
  getRegionsForCountry = country => {
    let countryCode = resolveCountryCode(country);
    return "US" === countryCode ? US_REGIONS : "CA" === countryCode ? CA_REGIONS : "GB" === countryCode ? GB_REGIONS : ALL_REGIONS
  },
  resolveRegionCode = (regionInput, regions = ALL_REGIONS) => {
    let trimmedInput = (regionInput ?? "").trim();
    if (!trimmedInput) return "";
    let upperInput = trimmedInput.toUpperCase(),
      codeMatch = regions.find(region => region.code.toUpperCase() === upperInput);
    if (codeMatch) return codeMatch.code;
    let normalizedInput = normalizeText(trimmedInput),
      nameMatch = regions.find(region => normalizeText(region.name) === normalizedInput);
    return nameMatch?.code ?? ""
  },
  normalizeRegionInput = (regionInput, regions = ALL_REGIONS) => {
    let trimmedInput = (regionInput ?? "").trim();
    if (!trimmedInput) return "";
    let regionCode = resolveRegionCode(trimmedInput, regions);
    return regions.find(region => region.code === regionCode)?.name ?? trimmedInput
  },
  normalizeAutofillLocation = ({ country: country, state: state, city: city }) => {
    let trimmedCountry = (country ?? "").trim(),
      regions = getRegionsForCountry(trimmedCountry),
      normalizedState = normalizeRegionInput(state, regions),
      trimmedCity = (city ?? "").trim();
    return { country: trimmedCountry, state: normalizedState, city: trimmedCity }
  }
