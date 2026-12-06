var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getOracleAddressOwner", () => getOracleAddressOwner),
  parcelHelpers.export(exports, "getOwnedOracleAddressInput", () => getOwnedOracleAddressInput),
  parcelHelpers.export(exports, "getOracleAddressLine1Value", () => getOracleAddressLine1Value),
  parcelHelpers.export(
    exports,
    "normalizeOracleStreetAddress",
    () => normalizeOracleStreetAddress
  ),
  parcelHelpers.export(exports, "hasOracleAddressLine1Value", () => hasOracleAddressLine1Value),
  parcelHelpers.export(exports, "isOracleAddressLine1Rule", () => isOracleAddressLine1Rule),
  parcelHelpers.export(
    exports,
    "isOracleAddressLine1SearchRule",
    () => isOracleAddressLine1SearchRule
  ),
  parcelHelpers.export(
    exports,
    "isOracleAddressLine1PlainInputRule",
    () => isOracleAddressLine1PlainInputRule
  ),
  parcelHelpers.export(
    exports,
    "describeOracleAddressLine1Rule",
    () => describeOracleAddressLine1Rule
  ),
  parcelHelpers.export(
    exports,
    "buildOracleAddressSearchTerm",
    () => buildOracleAddressSearchTerm
  ),
  parcelHelpers.export(
    exports,
    "buildOracleAddressLine1Operation",
    () => buildOracleAddressLine1Operation
  ),
  parcelHelpers.export(
    exports,
    "getOracleResolvedAddressLine1Value",
    () => getOracleResolvedAddressLine1Value
  ),
  parcelHelpers.export(
    exports,
    "resolveOracleAddressLine1Record",
    () => resolveOracleAddressLine1Record
  );
var _constants = require("~constants"),
  _enums = require("~core/enums");
let ORACLE_GEOCODER_SEARCH_URL = "https://elocation.oracle.com/AppIDGC000001/geocoder/resources/gcsearch",
  ORACLE_GEOCODER_HEADERS = {
    accept: "*/*",
    "accept-language": "en",
    "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36"
  },
  ADDRESS_LINE1_KEYS = new Set(["address", "address1", "addressline", "addressline1", "streetaddress"]),
  CITY_KEYS = new Set(["city", "townorcity"]),
  STATE_KEYS = new Set(["state", "stateprovince", "province", "region2"]),
  COUNTRY_KEYS = new Set(["country"]),
  ORACLE_ADDRESS_OWNER_SELECTOR = "address-form-v2, address-form, .apply-flow-block--personal-information-address, .apply-flow-block--personal-information-address-v2";
function getOracleAddressOwner(rule) {
  return rule.$input?.closest?.(ORACLE_ADDRESS_OWNER_SELECTOR) ?? null
}
function getOwnedOracleAddressInput(rule, owner) {
  let input = rule.$input;
  if (!owner.isConnected || !input?.tagName || !input.getAttribute) return null;
  let inputName = input.getAttribute("name");
  if (!inputName || !/^[\w-]+$/.test(inputName)) return input.isConnected && getOracleAddressOwner(rule) === owner ? input : null;
  let inputType = "type" in input ? input.type : undefined,
    matchingInputs = Array.from(owner.querySelectorAll(`${input.tagName.toLowerCase()}[name="${inputName}"]`))
      .filter(candidate => getOracleAddressOwner({ ...rule, $input: candidate }) === owner
        && ("type" in candidate ? candidate.type : undefined) === inputType
        && !candidate.closest?.('[hidden], [aria-hidden="true"], [inert], .input-row--invisible')
        && candidate.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false);
  return 1 === matchingInputs.length ? matchingInputs[0] : null
}
function isAddressDebugEnabled() {
  if ("undefined" == typeof window) return false;
  try {
    let debugKey = "tailorit_oraclecloud_combobox_debug";
    return "1" === new URLSearchParams(window.location?.search ?? "").get(debugKey)
      || window.localStorage?.getItem(debugKey) === "1"
  } catch {
    return false
  }
}
function logAddressDebug(stage, details = {}) {
  if (isAddressDebugEnabled())
    try {
      console.debug(`[OracleCloud][Address] ${stage} ${JSON.stringify({ t: Date.now(), ...details })}`)
    } catch {}
}
function normalizeText(value) {
  return Array.isArray(value)
    ? normalizeText(value.find(item => normalizeText(item)))
    : "string" == typeof value ? value.replace(/\s+/g, " ").trim() : ""
}
function normalizeKey(value) {
  return normalizeText(value).replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
}
function getRuleInputNameKey(rule) {
  let input = rule.$input;
  return normalizeKey(input?.getAttribute?.("name"))
}
function findRecordValueByKeys(record, keys) {
  for (let[key, value]of Object.entries(record ?? {})) {
    if (!keys.has(normalizeKey(key))) continue;
    let normalizedValue = normalizeText(value);
    if (normalizedValue) return normalizedValue
  }
  return ""
}
function resolveStateCode(state) {
  let normalizedState = normalizeText(state);
  if (!normalizedState) return "";
  let upperState = normalizedState.toUpperCase();
  if (_constants.STATE_MAP[upperState]) return upperState;
  let stateEntry = Object.entries(_constants.STATE_MAP)
    .find(([, stateName]) => stateName.toLowerCase() === normalizedState.toLowerCase());
  return stateEntry?.[0] ?? ""
}
function resolveStateName(state) {
  let stateCode = resolveStateCode(state);
  return stateCode ? _constants.STATE_MAP[stateCode] : normalizeText(state)
}
function stripTrailingStateFromCity(city) {
  let parts = city.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) return city;
  let trailingStateCode = resolveStateCode(parts[parts.length - 1]);
  return trailingStateCode ? parts.slice(0, -1).join(", ") : city
}
function resolveCountryFilter(country) {
  let normalizedCountry = normalizeText(country).toLowerCase();
  return "canada" === normalizedCountry || "ca" === normalizedCountry
    ? "CA"
    : "united states" === normalizedCountry
      || "united states of america" === normalizedCountry
      || "us" === normalizedCountry
      || "usa" === normalizedCountry
      || "u.s." === normalizedCountry
      || "u.s.a." === normalizedCountry
      ? "US"
      : ""
}
function getUrlOrigin(url) {
  try {
    return new URL(url).origin
  } catch {
    return
  }
}
function getOracleAddressLine1Value(rule, record) {
  let labelValue = findRecordValueByKeys(record, new Set([normalizeKey(rule.label)]));
  return labelValue || findRecordValueByKeys(record, ADDRESS_LINE1_KEYS)
}
let STREET_SUFFIX_ABBREVIATIONS = {
  st: "street",
  rd: "road",
  ave: "avenue",
  blvd: "boulevard",
  dr: "drive",
  ln: "lane",
  ct: "court",
  pl: "place"
};
function normalizeOracleStreetAddress(address) {
  return address
    .toLowerCase()
    .split(",")
    .map((segment, index) => {
      let normalizedSegment = segment.trim().replace(/\s+/g, " ");
      return 0 === index
        ? normalizedSegment.replace(
          /\s([a-z]+)\.?$/,
          (fullMatch, suffix) => Object.hasOwn(STREET_SUFFIX_ABBREVIATIONS, suffix) ? ` ${STREET_SUFFIX_ABBREVIATIONS[suffix]}` : fullMatch
        )
        : normalizedSegment
    })
    .join(",")
}
function hasOracleAddressLine1Value(rule, record) {
  return !!getOracleAddressLine1Value(rule, record)
}
function isOracleAddressLine1Rule(rule) {
  return ADDRESS_LINE1_KEYS.has(getRuleInputNameKey(rule)) || ADDRESS_LINE1_KEYS.has(normalizeKey(rule.label))
}
function isOracleAddressLine1SearchRule(rule) {
  if (!isOracleAddressLine1Rule(rule)) return false;
  let input = rule.$input,
    className = String(input?.className ?? ""),
    role = input?.getAttribute?.("role"),
    ariaControls = input?.getAttribute?.("aria-controls")?.trim(),
    ariaAutocomplete = input?.getAttribute?.("aria-autocomplete");
  return !!("combobox" === role
      || ariaControls
      || "list" === ariaAutocomplete
      || className.includes("cx-select-input")
      || className.includes("oj-searchselect-input"))
    || "string" != typeof input?.tagName && rule.type === _enums.FIELD_TYPE.SELECT
}
function isOracleAddressLine1PlainInputRule(rule) {
  if (!isOracleAddressLine1Rule(rule) || isOracleAddressLine1SearchRule(rule)) return false;
  let tagName = String(rule.$input?.tagName ?? "").toUpperCase();
  return "INPUT" === tagName || "TEXTAREA" === tagName
}
function describeOracleAddressLine1Rule(rule) {
  let input = rule.$input,
    className = String(input?.className ?? "");
  return {
    label: rule.label,
    ruleType: rule.type,
    inputName: input?.getAttribute?.("name") ?? null,
    tagName: String(input?.tagName ?? "").toUpperCase() || null,
    role: input?.getAttribute?.("role") ?? null,
    hasAriaControls: !!input?.getAttribute?.("aria-controls")?.trim(),
    ariaAutocomplete: input?.getAttribute?.("aria-autocomplete") ?? null,
    hasOracleSearchClass: className.includes("cx-select-input") || className.includes("oj-searchselect-input"),
    isSearchRule: isOracleAddressLine1SearchRule(rule),
    isPlainInputRule: isOracleAddressLine1PlainInputRule(rule)
  }
}
function buildOracleAddressSearchTerm({ addressLine1: addressLine1, city: city, state: state }) {
  let normalizedAddressLine1 = normalizeText(addressLine1),
    normalizedCity = stripTrailingStateFromCity(normalizeText(city)),
    stateName = resolveStateName(state);
  return normalizedAddressLine1 && normalizedCity && stateName
    ? [normalizedAddressLine1, normalizedCity, stateName].join(", ")
    : ""
}
function buildOracleAddressLine1Operation({ originalAnswer: originalAnswer, country: country, currentUrl: currentUrl }) {
  let pageOrigin = getUrlOrigin(currentUrl);
  return {
    field_type: "location",
    question: "What is your address line 1?",
    description: "Search and select the Oracle eLocation address option for Address Line 1. Oracle displays address candidates with city, state, and sometimes postal code.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: ORACLE_GEOCODER_SEARCH_URL,
      allowed_methods: ["GET"],
      headers: {
        ...ORACLE_GEOCODER_HEADERS,
        ...pageOrigin ? { origin: pageOrigin } : {},
        referer: currentUrl || "https://elocation.oracle.com/"
      },
      params: [
        {
          name: "q",
          location: "query",
          description: "Free-text address search query.",
          default_value: "",
          isSearchParam: true
        },
        {
          name: "limit",
          location: "query",
          description: "Maximum Oracle eLocation search result count.",
          default_value: "200",
          isMetaParam: true
        },
        {
          name: "country_filter",
          location: "query",
          description: "Oracle eLocation country filter.",
          default_value: resolveCountryFilter(country),
          isMetaParam: true
        },
        {
          name: "hnrank",
          location: "query",
          description: "Enable Oracle eLocation house-number ranking.",
          default_value: "true",
          isMetaParam: true
        }
      ]
    }
  }
}
function getOracleResolvedAddressLine1Value(resolution) {
  return resolution?.result?.action !== "SELECT_OPTIONS" ? "" : normalizeText(resolution.result.selected_values[0])
}
async function resolveOracleAddressLine1Record({
  currentUrl: currentUrl,
  rule: rule,
  record: record,
  resolveOperation: resolveOperation,
  includeSearchTermInDiagnostics: includeSearchTermInDiagnostics = true
}) {
  if (!isOracleAddressLine1SearchRule(rule)) return logAddressDebug(
    "resolve:skip",
    { reason: "not-searchable", rule: describeOracleAddressLine1Rule(rule) }
  ),
    record;
  let addressLine1 = getOracleAddressLine1Value(rule, record),
    city = findRecordValueByKeys(record, CITY_KEYS),
    state = findRecordValueByKeys(record, STATE_KEYS),
    country = findRecordValueByKeys(record, COUNTRY_KEYS),
    searchTerm = buildOracleAddressSearchTerm({ addressLine1: addressLine1, city: city, state: state });
  if (logAddressDebug("resolve:prepare", {
    rule: describeOracleAddressLine1Rule(rule),
    hasAddressLine1: !!addressLine1,
    addressLine1Length: addressLine1.length,
    hasCity: !!city,
    hasState: !!state,
    hasCountry: !!country,
    hasSearchTerm: !!searchTerm,
    searchTermLength: searchTerm.length
  }),
    !searchTerm)
    return logAddressDebug("resolve:fallback", { reason: "incomplete-address-context" }),
      record;
  let fallbackRecord = { ...record, [rule.label]: searchTerm },
    operation = buildOracleAddressLine1Operation({ originalAnswer: searchTerm, country: country, currentUrl: currentUrl }),
    countryFilter = operation.search_request_schema.params.find(param => "country_filter" === param.name)?.default_value;
  logAddressDebug("resolve:dispatch", {
    countryFilter: countryFilter,
    endpoint: new URL(operation.search_request_schema.url).hostname,
    hasReferer: !!operation.search_request_schema.headers.referer,
    ...includeSearchTermInDiagnostics ? { searchTerm: searchTerm } : {},
    searchTermLength: searchTerm.length
  });
  try {
    let resolution = await resolveOperation(operation),
      resolvedValue = getOracleResolvedAddressLine1Value(resolution),
      selectedValues = resolution?.result?.action === "SELECT_OPTIONS" ? resolution.result.selected_values : [];
    if (logAddressDebug("resolve:response", {
      action: resolution?.result?.action ?? null,
      selectedValueCount: selectedValues.length,
      selectedValueLengths: selectedValues.map(selectedValue => normalizeText(selectedValue).length),
      accepted: !!resolvedValue
    }),
      !resolvedValue)
      return logAddressDebug("resolve:fallback", {
        reason: "resolver-returned-no-selectable-option",
        localSearchTermLength: searchTerm.length
      }),
        fallbackRecord;
    return logAddressDebug("resolve:apply", { resolvedValueLength: resolvedValue.length }),
      { ...record, [rule.label]: resolvedValue }
  } catch (error) {
    return logAddressDebug(
      "resolve:error",
      { errorType: error instanceof Error ? error.name : typeof error }
    ),
      console.warn("[OracleCloud][Address] Failed to resolve Address Line 1:", error),
      fallbackRecord
  }
}
