import { sendToBackground } from "../../platform/messaging";
import { delay } from "../../utils/delay";
import { PINPOINT_COUNTRY_NATIVE_SELECT } from "./country";
import { PINPOINT_COUNTRY_FIELD_NAME, ADDRESS_LINE1_INPUT_NAME, FIND_ADDRESS_TRIGGER_SELECTOR, POPOVER_SEARCH_INPUT_SELECTOR, POPOVER_MENU_SELECTOR, CANDIDATE_WAIT_ATTEMPTS } from "../../constants/sites/pinpointhq";
function normalizeText(value) {
  return String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}
function toTrimmedString(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(toTrimmedString).find(Boolean) ?? "";
  if (value && typeof value === "object") {
    const record = value;
    return toTrimmedString(record.value ?? record.label ?? record.name);
  }
  return "";
}
function normalizeKey(key) {
  return toTrimmedString(key).replace(/[^a-z0-9]/gi, "").toLowerCase();
}
function findRegularAnswerValue(regularAnswers, labels) {
  if (!regularAnswers || typeof regularAnswers !== "object") return "";
  const answerMap = regularAnswers;
  const normalizedLabels = new Set(labels.map(normalizeKey));
  for (const [key, value] of Object.entries(answerMap)) {
    if (!normalizedLabels.has(normalizeKey(key))) continue;
    const text = toTrimmedString(value);
    if (text) return text;
  }
  return "";
}
function findProfileLocationValue(answer, keys) {
  if (!answer || typeof answer !== "object") return "";
  const answerRecord = answer;
  for (const profileData of [answerRecord.profileData, answerRecord.profile_data]) {
    if (!profileData || typeof profileData !== "object") continue;
    const profileRecord = profileData;
    const location = profileRecord.location ?? profileRecord.Location ?? profileRecord;
    for (const key of keys) {
      const text = toTrimmedString(location[key]);
      if (text) return text;
    }
  }
  return "";
}
export function getPinpointAddressSearchContext(answer) {
  const regularAnswers = answer && typeof answer === "object" ? answer.regular : undefined;
  const resolveValue = (regularLabels, profileKeys) => findRegularAnswerValue(regularAnswers, regularLabels) || findProfileLocationValue(answer, profileKeys);
  return {
    city: resolveValue(["City", "Town", "City/Town", "Town/City"], ["city", "town"]),
    state: resolveValue(["State", "Province", "Region", "State/Province", "State/Region", "County/State"], ["state", "province", "region", "county"]),
    postalCode: resolveValue(["Postal Code", "Postcode", "Zip", "ZIP Code", "Zip/Postal Code"], ["postal_code", "postalCode", "postcode", "zip", "zipCode"]),
    country: resolveValue(["Country"], ["country"])
  };
}
export function buildPinpointAddressSearchValue({
  addressLine1,
  city,
  state,
  postalCode,
  country
}: Record<string, any>) {
  const seenParts = new Set();
  return [addressLine1, city, state, postalCode, country].map(toTrimmedString).filter(part => {
    const normalizedPart = normalizeText(part);
    return !(!normalizedPart || seenParts.has(normalizedPart)) && (seenParts.add(normalizedPart), true);
  }).join(", ");
}
function getUrlOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}
function logAddress(message, details = {}) {
  console.info("[PinpointHQ][Address]", message, details);
}
function setNativeInputValue(input, value) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
export function isPinpointAddressLine1Rule(rule) {
  const input = rule.$input;
  return input?.name === ADDRESS_LINE1_INPUT_NAME || input?.getAttribute?.("name") === ADDRESS_LINE1_INPUT_NAME;
}
export function hasPinpointFindAddress(root = document) {
  return !!root.querySelector(FIND_ADDRESS_TRIGGER_SELECTOR);
}
export function buildPinpointAddressSearchOperation({
  currentUrl,
  addressLine1,
  city,
  state,
  postalCode,
  country,
  countryCode
}: Record<string, any>) {
  const origin = getUrlOrigin(currentUrl);
  return {
    field_type: "location",
    question: "Find Address",
    description: "Search Pinpoint Find Address with Address Line 1, City, State or Province, Postal Code, and Country. The response contains addresses with formattedAddress and structured address context. Select only the address matching the original answer.",
    original_answer: buildPinpointAddressSearchValue({
      addressLine1,
      city,
      state,
      postalCode,
      country
    }),
    search_request_schema: {
      url: `${origin}/mapbox/autocomplete`,
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json, text/plain, */*",
        ...(origin ? {
          origin,
          referer: currentUrl
        } : {})
      },
      params: [{
        name: "query",
        location: "query",
        description: "Pinpoint address search query.",
        default_value: "",
        isSearchParam: true
      }, {
        name: "countryCode",
        location: "query",
        description: "Committed Pinpoint Country ISO2 value.",
        default_value: countryCode,
        isMetaParam: true
      }]
    }
  };
}
export function findUniquePinpointAddressCandidate(candidates, selectedValue) {
  const normalizedValue = normalizeText(selectedValue);
  if (!normalizedValue) return null;
  const matches = candidates.filter(candidate => [candidate.text, ...(candidate.exactTexts ?? [])].some(text => normalizeText(text) === normalizedValue));
  return matches.length === 1 ? matches[0] : null;
}
function getCommittedCountry(root) {
  const countryContainer = root.querySelector("#address-country");
  const hiddenCountryInput = Array.from(countryContainer?.querySelectorAll('input[type="hidden"]') ?? []).find(input => input.name === PINPOINT_COUNTRY_FIELD_NAME);
  const nativeCountrySelect = countryContainer?.querySelector(PINPOINT_COUNTRY_NATIVE_SELECT);
  const hiddenCountryCode = String(hiddenCountryInput?.value ?? "").trim().toUpperCase();
  const selectCountryCode = String(nativeCountrySelect?.value ?? "").trim().toUpperCase();
  const countryCode = /^[A-Z]{2}$/.test(hiddenCountryCode) ? hiddenCountryCode : /^[A-Z]{2}$/.test(selectCountryCode) ? selectCountryCode : "";
  const country = toTrimmedString(nativeCountrySelect?.selectedOptions?.[0]?.textContent);
  return {
    countryCode,
    country
  };
}
async function waitFor(getResult, maxAttempts = 20) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const result = getResult();
    if (result) return result;
    await delay(50);
  }
  return null;
}
export async function waitForUniquePinpointAddressCandidate(getCandidates, selectedValue) {
  return await waitFor(() => findUniquePinpointAddressCandidate(getCandidates(), selectedValue), CANDIDATE_WAIT_ATTEMPTS);
}
function collectElementTexts(element) {
  const elements = [element, ...Array.from(element.querySelectorAll("*"))];
  return Array.from(new Set(elements.map(node => String(node.innerText || node.textContent || "").replace(/\s+/g, " ").trim()).filter(Boolean)));
}
function getAddressCandidates(root) {
  const menu = root.querySelector(POPOVER_MENU_SELECTOR);
  if (!menu) return [];
  const menuItems = Array.from(menu.querySelectorAll(".bp3-menu-item, [role=menuitem], button, a"));
  const topLevelItems = (menuItems.length > 0 ? menuItems : Array.from(menu.children)).filter((item, _index, items) => !items.some(otherItem => otherItem !== item && otherItem.contains(item)));
  return topLevelItems.map(menuItem => ({
    element: menuItem,
    text: String(menuItem.textContent ?? "").replace(/\s+/g, " ").trim(),
    exactTexts: collectElementTexts(menuItem)
  })).filter(candidate => !!candidate.text);
}
function getSelectedAddressValue(response) {
  return response?.result.action === "SELECT_OPTIONS" ? String(response.result.selected_values[0] ?? "").trim() : "";
}
export async function fillPinpointAddressLine1Search({
  rule,
  value,
  currentUrl,
  addressContext = {},
  root = document,
  resolveOperation = async operation => await sendToBackground({
    name: "resolveAutofillOperation",
    body: {
      operation,
      source: "pinpointhq"
    }
  })
}) {
  const addressLine1 = String(value ?? "").trim();
  const committedCountry = getCommittedCountry(root);
  const countryCode = committedCountry.countryCode;
  const country = (addressContext as any).country || committedCountry.country;
  const searchValue = buildPinpointAddressSearchValue({
    addressLine1,
    ...addressContext,
    country
  });
  const targetInput = rule.$input;
  logAddress("search:prepare", {
    hasCountryCode: !!countryCode,
    searchLength: searchValue.length,
    hasCity: !!(addressContext as any).city,
    hasState: !!(addressContext as any).state,
    hasPostalCode: !!(addressContext as any).postalCode,
    hasCountry: !!country,
    hasTarget: !!targetInput
  });
  if (!addressLine1 || !countryCode || !targetInput || !isPinpointAddressLine1Rule(rule)) return false;
  let selectedAddress = "";
  try {
    selectedAddress = getSelectedAddressValue(await resolveOperation(buildPinpointAddressSearchOperation({
      currentUrl,
      addressLine1,
      ...addressContext,
      country,
      countryCode
    })));
  } catch {
    logAddress("search:resolver-error");
    return false;
  }
  if (!selectedAddress) {
    logAddress("search:no-selected-address");
    return false;
  }
  const findAddressTrigger = root.querySelector<HTMLElement>(FIND_ADDRESS_TRIGGER_SELECTOR);
  if (!findAddressTrigger) {
    logAddress("search:no-trigger");
    return false;
  }
  findAddressTrigger.click();
  const liveInput = await waitFor(() => root.querySelector(POPOVER_SEARCH_INPUT_SELECTOR));
  if (!liveInput) {
    logAddress("search:no-live-input");
    return false;
  }
  setNativeInputValue(liveInput, selectedAddress);
  let candidateCount = 0;
  const matchedCandidate = await waitForUniquePinpointAddressCandidate(() => {
    const candidates = getAddressCandidates(root);
    candidateCount = candidates.length;
    return candidates;
  }, selectedAddress);
  logAddress("search:candidates", {
    count: candidateCount,
    exactMatch: !!matchedCandidate
  });
  if (!matchedCandidate?.element) return false;
  const previousValue = String(targetInput.value ?? "").trim();
  matchedCandidate.element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  matchedCandidate.element.click();
  const committedInput = await waitFor(() => {
    const currentValue = String(targetInput.value ?? "").trim();
    return targetInput.isConnected && !targetInput.matches(":disabled") && !targetInput.readOnly && currentValue && (currentValue !== previousValue || normalizeText(currentValue) === normalizeText(addressLine1)) ? targetInput : null;
  });
  logAddress("search:commit", {
    committed: !!committedInput
  });
  return !!committedInput;
}
