var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPinpointAddressSearchContext",
    () => getPinpointAddressSearchContext
  ),
  parcelHelpers.export(
    exports,
    "buildPinpointAddressSearchValue",
    () => buildPinpointAddressSearchValue
  ),
  parcelHelpers.export(exports, "isPinpointAddressLine1Rule", () => isPinpointAddressLine1Rule),
  parcelHelpers.export(exports, "hasPinpointFindAddress", () => hasPinpointFindAddress),
  parcelHelpers.export(
    exports,
    "buildPinpointAddressSearchOperation",
    () => buildPinpointAddressSearchOperation
  ),
  parcelHelpers.export(
    exports,
    "findUniquePinpointAddressCandidate",
    () => findUniquePinpointAddressCandidate
  ),
  parcelHelpers.export(
    exports,
    "waitForUniquePinpointAddressCandidate",
    () => waitForUniquePinpointAddressCandidate
  ),
  parcelHelpers.export(
    exports,
    "fillPinpointAddressLine1Search",
    () => fillPinpointAddressLine1Search
  );
var _messaging = require("@plasmohq/messaging"),
  _delay = require("~utils/delay"),
  _country = require("./country");
let ADDRESS_LINE1_INPUT_NAME = "application_form[application][address1]",
  COUNTRY_INPUT_NAME = "application_form[application][country]",
  FIND_ADDRESS_TRIGGER_SELECTOR = "#google-places-autocomplete button.bp3-select-button",
  SELECT_POPOVER_SELECTOR = ".bp3-portal .bp3-select-popover",
  POPOVER_SEARCH_INPUT_SELECTOR = `${SELECT_POPOVER_SELECTOR} input.bp3-input`,
  POPOVER_MENU_SELECTOR = `${SELECT_POPOVER_SELECTOR} ul.bp3-menu`,
  CANDIDATE_WAIT_ATTEMPTS = 100;
function normalizeText(value) {
  return String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()
}
function toTrimmedString(value) {
  if ("string" == typeof value) return value.trim();
  if (Array.isArray(value)) return value.map(toTrimmedString).find(Boolean) ?? "";
  if (value && "object" == typeof value) {
    let record = value;
    return toTrimmedString(record.value ?? record.label ?? record.name)
  }
  return ""
}
function normalizeKey(key) {
  return toTrimmedString(key).replace(/[^a-z0-9]/gi, "").toLowerCase()
}
function findRegularAnswerValue(regularAnswers, labels) {
  if (!regularAnswers || "object" != typeof regularAnswers) return "";
  let answerMap = regularAnswers,
    normalizedLabels = new Set(labels.map(normalizeKey));
  for (let[key, value]of Object.entries(answerMap)) {
    if (!normalizedLabels.has(normalizeKey(key))) continue;
    let text = toTrimmedString(value);
    if (text) return text
  }
  return ""
}
function findProfileLocationValue(answer, keys) {
  if (!answer || "object" != typeof answer) return "";
  let answerRecord = answer;
  for (let profileData of [answerRecord.profileData, answerRecord.profile_data]) {
    if (!profileData || "object" != typeof profileData) continue;
    let profileRecord = profileData,
      location = profileRecord.location ?? profileRecord.Location ?? profileRecord;
    for (let key of keys) {
      let text = toTrimmedString(location[key]);
      if (text) return text
    }
  }
  return ""
}
function getPinpointAddressSearchContext(answer) {
  let regularAnswers = answer && "object" == typeof answer ? answer.regular : undefined,
    resolveValue = (regularLabels, profileKeys) => findRegularAnswerValue(regularAnswers, regularLabels) || findProfileLocationValue(answer, profileKeys);
  return {
    city: resolveValue(["City", "Town", "City/Town", "Town/City"], ["city", "town"]),
    state: resolveValue(
      ["State", "Province", "Region", "State/Province", "State/Region", "County/State"],
      ["state", "province", "region", "county"]
    ),
    postalCode: resolveValue(
      ["Postal Code", "Postcode", "Zip", "ZIP Code", "Zip/Postal Code"],
      ["postal_code", "postalCode", "postcode", "zip", "zipCode"]
    ),
    country: resolveValue(["Country"], ["country"])
  }
}
function buildPinpointAddressSearchValue({ addressLine1: addressLine1, city: city, state: state, postalCode: postalCode, country: country }) {
  let seenParts = new Set;
  return [addressLine1, city, state, postalCode, country]
    .map(toTrimmedString)
    .filter(part => {
      let normalizedPart = normalizeText(part);
      return !(!normalizedPart || seenParts.has(normalizedPart)) && (seenParts.add(normalizedPart), true)
    })
    .join(", ")
}
function getUrlOrigin(url) {
  try {
    return new URL(url).origin
  } catch {
    return ""
  }
}
function logAddress(message, details = {}) {
  console.info("[PinpointHQ][Address]", message, details)
}
function setNativeInputValue(input, value) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function isPinpointAddressLine1Rule(rule) {
  let input = rule.$input;
  return input?.name === ADDRESS_LINE1_INPUT_NAME || input?.getAttribute?.("name") === ADDRESS_LINE1_INPUT_NAME
}
function hasPinpointFindAddress(root = document) {
  return !!root.querySelector(FIND_ADDRESS_TRIGGER_SELECTOR)
}
function buildPinpointAddressSearchOperation({
  currentUrl: currentUrl,
  addressLine1: addressLine1,
  city: city,
  state: state,
  postalCode: postalCode,
  country: country,
  countryCode: countryCode
}) {
  let origin = getUrlOrigin(currentUrl);
  return {
    field_type: "location",
    question: "Find Address",
    description: "Search Pinpoint Find Address with Address Line 1, City, State or Province, Postal Code, and Country. The response contains addresses with formattedAddress and structured address context. Select only the address matching the original answer.",
    original_answer: buildPinpointAddressSearchValue({
      addressLine1: addressLine1,
      city: city,
      state: state,
      postalCode: postalCode,
      country: country
    }),
    search_request_schema: {
      url: `${origin}/mapbox/autocomplete`,
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json, text/plain, */*",
        ...origin ? { origin: origin, referer: currentUrl } : {}
      },
      params: [
        {
          name: "query",
          location: "query",
          description: "Pinpoint address search query.",
          default_value: "",
          isSearchParam: true
        },
        {
          name: "countryCode",
          location: "query",
          description: "Committed Pinpoint Country ISO2 value.",
          default_value: countryCode,
          isMetaParam: true
        }
      ]
    }
  }
}
function findUniquePinpointAddressCandidate(candidates, selectedValue) {
  let normalizedValue = normalizeText(selectedValue);
  if (!normalizedValue) return null;
  let matches = candidates.filter(candidate => [candidate.text, ...candidate.exactTexts ?? []].some(text => normalizeText(text) === normalizedValue));
  return 1 === matches.length ? matches[0] : null
}
function getCommittedCountry(root) {
  let countryContainer = root.querySelector("#address-country"),
    hiddenCountryInput = Array.from(countryContainer?.querySelectorAll('input[type="hidden"]') ?? [])
      .find(input => input.name === COUNTRY_INPUT_NAME),
    nativeCountrySelect = countryContainer?.querySelector(_country.PINPOINT_COUNTRY_NATIVE_SELECT),
    hiddenCountryCode = String(hiddenCountryInput?.value ?? "").trim().toUpperCase(),
    selectCountryCode = String(nativeCountrySelect?.value ?? "").trim().toUpperCase(),
    countryCode = /^[A-Z]{2}$/.test(hiddenCountryCode)
      ? hiddenCountryCode
      : /^[A-Z]{2}$/.test(selectCountryCode) ? selectCountryCode : "",
    country = toTrimmedString(nativeCountrySelect?.selectedOptions?.[0]?.textContent);
  return { countryCode: countryCode, country: country }
}
async function waitFor(getResult, maxAttempts = 20) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let result = getResult();
    if (result) return result;
    await (0, _delay.delay)(50)
  }
  return null
}
async function waitForUniquePinpointAddressCandidate(getCandidates, selectedValue) {
  return await waitFor(
    () => findUniquePinpointAddressCandidate(getCandidates(), selectedValue),
    CANDIDATE_WAIT_ATTEMPTS
  )
}
function collectElementTexts(element) {
  let elements = [element, ...Array.from(element.querySelectorAll("*"))];
  return Array.from(new Set(elements.map(node => String(node.innerText || node.textContent || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)))
}
function getAddressCandidates(root) {
  let menu = root.querySelector(POPOVER_MENU_SELECTOR);
  if (!menu) return [];
  let menuItems = Array.from(menu.querySelectorAll(".bp3-menu-item, [role=menuitem], button, a")),
    topLevelItems = (menuItems.length > 0 ? menuItems : Array.from(menu.children)).filter((item, _index, items) => !items.some(otherItem => otherItem !== item && otherItem.contains(item)));
  return topLevelItems.map(menuItem => ({
      element: menuItem,
      text: String(menuItem.textContent ?? "").replace(/\s+/g, " ").trim(),
      exactTexts: collectElementTexts(menuItem)
    }))
    .filter(candidate => !!candidate.text)
}
function getSelectedAddressValue(response) {
  return response?.result.action === "SELECT_OPTIONS" ? String(response.result.selected_values[0] ?? "").trim() : ""
}
async function fillPinpointAddressLine1Search({
  rule: rule,
  value: value,
  currentUrl: currentUrl,
  addressContext: addressContext = {},
  root: root = document,
  resolveOperation: resolveOperation = async operation => await (0, _messaging.sendToBackground)({
    name: "resolveAutofillOperation",
    body: { operation: operation, source: "pinpointhq" }
  })
}) {
  let addressLine1 = String(value ?? "").trim(),
    committedCountry = getCommittedCountry(root),
    countryCode = committedCountry.countryCode,
    country = addressContext.country || committedCountry.country,
    searchValue = buildPinpointAddressSearchValue({ addressLine1: addressLine1, ...addressContext, country: country }),
    targetInput = rule.$input;
  if (logAddress("search:prepare", {
    hasCountryCode: !!countryCode,
    searchLength: searchValue.length,
    hasCity: !!addressContext.city,
    hasState: !!addressContext.state,
    hasPostalCode: !!addressContext.postalCode,
    hasCountry: !!country,
    hasTarget: !!targetInput
  }),
    !addressLine1 || !countryCode || !targetInput || !isPinpointAddressLine1Rule(rule))
    return false;
  let selectedAddress = "";
  try {
    selectedAddress = getSelectedAddressValue(await resolveOperation(buildPinpointAddressSearchOperation({
      currentUrl: currentUrl,
      addressLine1: addressLine1,
      ...addressContext,
      country: country,
      countryCode: countryCode
    })))
  } catch {
    return logAddress("search:resolver-error"), false
  }
  if (!selectedAddress) return logAddress("search:no-selected-address"), false;
  let findAddressTrigger = root.querySelector(FIND_ADDRESS_TRIGGER_SELECTOR);
  if (!findAddressTrigger) return logAddress("search:no-trigger"), false;
  findAddressTrigger.click();
  let liveInput = await waitFor(() => root.querySelector(POPOVER_SEARCH_INPUT_SELECTOR));
  if (!liveInput) return logAddress("search:no-live-input"), false;
  setNativeInputValue(liveInput, selectedAddress);
  let candidateCount = 0,
    matchedCandidate = await waitForUniquePinpointAddressCandidate(
      () => {
        let candidates = getAddressCandidates(root);
        return candidateCount = candidates.length, candidates
      },
      selectedAddress
    );
  if (logAddress("search:candidates", { count: candidateCount, exactMatch: !!matchedCandidate }),
    !matchedCandidate?.element) return false;
  let previousValue = String(targetInput.value ?? "").trim();
  matchedCandidate.element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    matchedCandidate.element.click();
  let committedInput = await waitFor(() => {
    let currentValue = String(targetInput.value ?? "").trim();
    return targetInput.isConnected
      && !targetInput.matches(":disabled")
      && !targetInput.readOnly
      && currentValue
      && (currentValue !== previousValue || normalizeText(currentValue) === normalizeText(addressLine1))
      ? targetInput
      : null
  });
  return logAddress("search:commit", { committed: !!committedInput }),
    !!committedInput
}
