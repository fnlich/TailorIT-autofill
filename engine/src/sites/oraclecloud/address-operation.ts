import { STATE_MAP } from "../../constants/general";
import { FIELD_TYPE } from "../../constants/core-enums";
import { ORACLE_GEOCODER_SEARCH_URL, ORACLE_GEOCODER_HEADERS, ADDRESS_LINE1_KEYS, CITY_KEYS, STATE_KEYS, COUNTRY_KEYS, ORACLE_ADDRESS_OWNER_SELECTOR, ADDRESS_OPERATION_STREET_SUFFIX_ABBREVIATIONS, DEBUG_KEY } from "../../constants/sites/oraclecloud";
export function getOracleAddressOwner(rule) {
  return rule.$input?.closest?.(ORACLE_ADDRESS_OWNER_SELECTOR) ?? null;
}
export function getOwnedOracleAddressInput(rule, owner) {
  const input = rule.$input;
  if (!owner.isConnected || !input?.tagName || !input.getAttribute) return null;
  const inputName = input.getAttribute("name");
  if (!inputName || !/^[\w-]+$/.test(inputName)) return input.isConnected && getOracleAddressOwner(rule) === owner ? input : null;
  const inputType = "type" in input ? input.type : undefined;
  const matchingInputs = Array.from(owner.querySelectorAll(`${input.tagName.toLowerCase()}[name="${inputName}"]`)).filter(candidate => getOracleAddressOwner({
    ...rule,
    $input: candidate
  }) === owner && ("type" in candidate ? candidate.type : undefined) === inputType && !candidate.closest?.('[hidden], [aria-hidden="true"], [inert], .input-row--invisible') && candidate.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) !== false);
  return matchingInputs.length === 1 ? matchingInputs[0] : null;
}
function isAddressDebugEnabled() {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location?.search ?? "").get(DEBUG_KEY) === "1" || window.localStorage?.getItem(DEBUG_KEY) === "1";
  } catch {
    return false;
  }
}
function logAddressDebug(stage, details = {}) {
  if (isAddressDebugEnabled()) try {
    console.debug(`[OracleCloud][Address] ${stage} ${JSON.stringify({
      t: Date.now(),
      ...details
    })}`);
  } catch {}
}
function normalizeText(value) {
  return Array.isArray(value) ? normalizeText(value.find(item => normalizeText(item))) : typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}
function normalizeKey(value) {
  return normalizeText(value).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
function getRuleInputNameKey(rule) {
  const input = rule.$input;
  return normalizeKey(input?.getAttribute?.("name"));
}
function findRecordValueByKeys(record, keys) {
  for (const [key, value] of Object.entries(record ?? {})) {
    if (!keys.has(normalizeKey(key))) continue;
    const normalizedValue = normalizeText(value);
    if (normalizedValue) return normalizedValue;
  }
  return "";
}
function resolveStateCode(state) {
  const normalizedState = normalizeText(state);
  if (!normalizedState) return "";
  const upperState = normalizedState.toUpperCase();
  if (STATE_MAP[upperState]) return upperState;
  const stateEntry = Object.entries(STATE_MAP).find(([, stateName]) => stateName.toLowerCase() === normalizedState.toLowerCase());
  return stateEntry?.[0] ?? "";
}
function resolveStateName(state) {
  const stateCode = resolveStateCode(state);
  return stateCode ? STATE_MAP[stateCode] : normalizeText(state);
}
function stripTrailingStateFromCity(city) {
  const parts = city.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) return city;
  const trailingStateCode = resolveStateCode(parts[parts.length - 1]);
  return trailingStateCode ? parts.slice(0, -1).join(", ") : city;
}
function resolveCountryFilter(country) {
  const normalizedCountry = normalizeText(country).toLowerCase();
  return normalizedCountry === "canada" || normalizedCountry === "ca" ? "CA" : normalizedCountry === "united states" || normalizedCountry === "united states of america" || normalizedCountry === "us" || normalizedCountry === "usa" || normalizedCountry === "u.s." || normalizedCountry === "u.s.a." ? "US" : "";
}
function getUrlOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return;
  }
}
export function getOracleAddressLine1Value(rule, record) {
  const labelValue = findRecordValueByKeys(record, new Set([normalizeKey(rule.label)]));
  return labelValue || findRecordValueByKeys(record, ADDRESS_LINE1_KEYS);
}
export function normalizeOracleStreetAddress(address) {
  return address.toLowerCase().split(",").map((segment, index) => {
    const normalizedSegment = segment.trim().replace(/\s+/g, " ");
    return index === 0 ? normalizedSegment.replace(/\s([a-z]+)\.?$/, (fullMatch, suffix) => Object.hasOwn(ADDRESS_OPERATION_STREET_SUFFIX_ABBREVIATIONS, suffix) ? ` ${ADDRESS_OPERATION_STREET_SUFFIX_ABBREVIATIONS[suffix]}` : fullMatch) : normalizedSegment;
  }).join(",");
}
export function hasOracleAddressLine1Value(rule, record) {
  return !!getOracleAddressLine1Value(rule, record);
}
export function isOracleAddressLine1Rule(rule) {
  return ADDRESS_LINE1_KEYS.has(getRuleInputNameKey(rule)) || ADDRESS_LINE1_KEYS.has(normalizeKey(rule.label));
}
export function isOracleAddressLine1SearchRule(rule) {
  if (!isOracleAddressLine1Rule(rule)) return false;
  const input = rule.$input;
  const className = String(input?.className ?? "");
  const role = input?.getAttribute?.("role");
  const ariaControls = input?.getAttribute?.("aria-controls")?.trim();
  const ariaAutocomplete = input?.getAttribute?.("aria-autocomplete");
  return !!(role === "combobox" || ariaControls || ariaAutocomplete === "list" || className.includes("cx-select-input") || className.includes("oj-searchselect-input")) || typeof input?.tagName !== "string" && rule.type === FIELD_TYPE.SELECT;
}
export function isOracleAddressLine1PlainInputRule(rule) {
  if (!isOracleAddressLine1Rule(rule) || isOracleAddressLine1SearchRule(rule)) return false;
  const tagName = String(rule.$input?.tagName ?? "").toUpperCase();
  return tagName === "INPUT" || tagName === "TEXTAREA";
}
export function describeOracleAddressLine1Rule(rule) {
  const input = rule.$input;
  const className = String(input?.className ?? "");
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
  };
}
export function buildOracleAddressSearchTerm({
  addressLine1,
  city,
  state
}) {
  const normalizedAddressLine1 = normalizeText(addressLine1);
  const normalizedCity = stripTrailingStateFromCity(normalizeText(city));
  const stateName = resolveStateName(state);
  return normalizedAddressLine1 && normalizedCity && stateName ? [normalizedAddressLine1, normalizedCity, stateName].join(", ") : "";
}
export function buildOracleAddressLine1Operation({
  originalAnswer,
  country,
  currentUrl
}) {
  const pageOrigin = getUrlOrigin(currentUrl);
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
        ...(pageOrigin ? {
          origin: pageOrigin
        } : {}),
        referer: currentUrl || "https://elocation.oracle.com/"
      },
      params: [{
        name: "q",
        location: "query",
        description: "Free-text address search query.",
        default_value: "",
        isSearchParam: true
      }, {
        name: "limit",
        location: "query",
        description: "Maximum Oracle eLocation search result count.",
        default_value: "200",
        isMetaParam: true
      }, {
        name: "country_filter",
        location: "query",
        description: "Oracle eLocation country filter.",
        default_value: resolveCountryFilter(country),
        isMetaParam: true
      }, {
        name: "hnrank",
        location: "query",
        description: "Enable Oracle eLocation house-number ranking.",
        default_value: "true",
        isMetaParam: true
      }]
    }
  };
}
export function getOracleResolvedAddressLine1Value(resolution) {
  return resolution?.result?.action !== "SELECT_OPTIONS" ? "" : normalizeText(resolution.result.selected_values[0]);
}
export async function resolveOracleAddressLine1Record({
  currentUrl,
  rule,
  record,
  resolveOperation,
  includeSearchTermInDiagnostics = true
}) {
  if (!isOracleAddressLine1SearchRule(rule)) {
    logAddressDebug("resolve:skip", {
      reason: "not-searchable",
      rule: describeOracleAddressLine1Rule(rule)
    });
    return record;
  }
  const addressLine1 = getOracleAddressLine1Value(rule, record);
  const city = findRecordValueByKeys(record, CITY_KEYS);
  const state = findRecordValueByKeys(record, STATE_KEYS);
  const country = findRecordValueByKeys(record, COUNTRY_KEYS);
  const searchTerm = buildOracleAddressSearchTerm({
    addressLine1,
    city,
    state
  });
  logAddressDebug("resolve:prepare", {
    rule: describeOracleAddressLine1Rule(rule),
    hasAddressLine1: !!addressLine1,
    addressLine1Length: addressLine1.length,
    hasCity: !!city,
    hasState: !!state,
    hasCountry: !!country,
    hasSearchTerm: !!searchTerm,
    searchTermLength: searchTerm.length
  });
  if (!searchTerm) {
    logAddressDebug("resolve:fallback", {
      reason: "incomplete-address-context"
    });
    return record;
  }
  const fallbackRecord = {
    ...record,
    [rule.label]: searchTerm
  };
  const operation = buildOracleAddressLine1Operation({
    originalAnswer: searchTerm,
    country,
    currentUrl
  });
  const countryFilter = operation.search_request_schema.params.find(param => param.name === "country_filter")?.default_value;
  logAddressDebug("resolve:dispatch", {
    countryFilter,
    endpoint: new URL(operation.search_request_schema.url).hostname,
    hasReferer: !!operation.search_request_schema.headers.referer,
    ...(includeSearchTermInDiagnostics ? {
      searchTerm
    } : {}),
    searchTermLength: searchTerm.length
  });
  try {
    const resolution = await resolveOperation(operation);
    const resolvedValue = getOracleResolvedAddressLine1Value(resolution);
    const selectedValues = resolution?.result?.action === "SELECT_OPTIONS" ? resolution.result.selected_values : [];
    logAddressDebug("resolve:response", {
      action: resolution?.result?.action ?? null,
      selectedValueCount: selectedValues.length,
      selectedValueLengths: selectedValues.map(selectedValue => normalizeText(selectedValue).length),
      accepted: !!resolvedValue
    });
    if (!resolvedValue) {
      logAddressDebug("resolve:fallback", {
        reason: "resolver-returned-no-selectable-option",
        localSearchTermLength: searchTerm.length
      });
      return fallbackRecord;
    }
    logAddressDebug("resolve:apply", {
      resolvedValueLength: resolvedValue.length
    });
    return {
      ...record,
      [rule.label]: resolvedValue
    };
  } catch (error) {
    logAddressDebug("resolve:error", {
      errorType: error instanceof Error ? error.name : typeof error
    });
    console.warn("[OracleCloud][Address] Failed to resolve Address Line 1:", error);
    return fallbackRecord;
  }
}
