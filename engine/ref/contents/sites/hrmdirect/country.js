var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeHrmdirectCountry", () => normalizeHrmdirectCountry),
  parcelHelpers.export(
    exports,
    "resolveHrmdirectCountryOption",
    () => resolveHrmdirectCountryOption
  ),
  parcelHelpers.export(
    exports,
    "isHrmdirectMainCountrySelect",
    () => isHrmdirectMainCountrySelect
  ),
  parcelHelpers.export(
    exports,
    "findHrmdirectMainCountrySelect",
    () => findHrmdirectMainCountrySelect
  ),
  parcelHelpers.export(exports, "fillHrmdirectCountry", () => fillHrmdirectCountry),
  parcelHelpers.export(
    exports,
    "waitForHrmdirectStateProvince",
    () => waitForHrmdirectStateProvince
  ),
  parcelHelpers.export(
    exports,
    "getHrmdirectStateProvinceControl",
    () => getHrmdirectStateProvinceControl
  ),
  parcelHelpers.export(exports, "prefillHrmdirectCountry", () => prefillHrmdirectCountry),
  parcelHelpers.export(exports, "runHrmdirectCountryPrefill", () => runHrmdirectCountryPrefill),
  parcelHelpers.export(
    exports,
    "partitionHrmdirectCountryRules",
    () => partitionHrmdirectCountryRules
  ),
  parcelHelpers.export(
    exports,
    "reconcileHrmdirectCountryProgress",
    () => reconcileHrmdirectCountryProgress
  );
var _referenceFields = require("./reference-fields"),
  _country = require("~constants/country"),
  _autofillCountry = require("~contents/shared/autofill-country");
let MIN_COUNTRY_OPTION_COUNT = 200,
  COUNTRY_COMMIT_POLL_COUNT = 6,
  COUNTRY_COMMIT_POLL_MS = 50,
  STATE_PROVINCE_MAX_ATTEMPTS = 20,
  STATE_PROVINCE_POLL_MS = 50,
  STATE_PROVINCE_STABLE_POLLS = 2,
  COUNTRY_ALIASES = {
    US: new Set(["us", "usa", "united states", "united states of america"]),
    CA: new Set(["ca", "canada"]),
    GB: new Set(["uk", "gb", "great britain", "united kingdom"])
  },
  SUPPLEMENTAL_COUNTRIES = [
    { iso2: "BL", names: ["Saint Barthelemy"] },
    {
      iso2: "BQ",
      names: ["Bonaire", "Saba", "Sint Eustatius", "Bonaire Sint Eustatius and Saba", "Caribbean Netherlands"]
    },
    { iso2: "EH", names: ["Western Sahara"] },
    { iso2: "GG", names: ["Guernsey"] },
    { iso2: "IM", names: ["Isle of Man"] },
    { iso2: "JE", names: ["Jersey"] },
    { iso2: "ME", names: ["Montenegro"] },
    { iso2: "MF", names: ["Saint Martin French part"] },
    { iso2: "RS", names: ["Serbia", "CS"] },
    { iso2: "SS", names: ["South Sudan"] },
    { iso2: "UM", names: ["United States Minor Outlying Islands"] }
  ],
  LEGACY_ISO2_REPLACEMENTS = { CS: "RS", FX: "FR" },
  US_STATE_CODES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ")),
  CA_PROVINCE_CODES = new Set("AB BC MB NB NL NS NT NU ON PE QC SK YT".split(" "));
function normalizeHrmdirectCountry(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /[\p{P}\p{S}]+/gu,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function normalizeIso2(value) {
  let code = String(value ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null
}
function resolveCountryIso2(country) {
  let normalized = normalizeHrmdirectCountry(country);
  if (!normalized) return null;
  for (let[iso2, aliases]of Object.entries(COUNTRY_ALIASES))
    if (aliases.has(normalized)) return iso2;
  let candidateIso2s = new Set;
  for (let entry of SUPPLEMENTAL_COUNTRIES)
    (normalized === entry.iso2.toLowerCase() || entry.names.some(name => normalizeHrmdirectCountry(name) === normalized))
      && candidateIso2s.add(entry.iso2);
  for (let option of _country.COUNTRY_OPTIONS) {
    let optionIso2 = normalizeIso2(option.code);
    optionIso2
      && (normalized === optionIso2.toLowerCase()
        || normalizeHrmdirectCountry(option.label) === normalized
        || normalizeHrmdirectCountry(option.value) === normalized)
      && candidateIso2s.add(LEGACY_ISO2_REPLACEMENTS[optionIso2] ?? optionIso2)
  }
  return 1 === candidateIso2s.size ? Array.from(candidateIso2s)[0] : null
}
function resolveHrmdirectCountryOption(options, country) {
  try {
    let targetIso2 = resolveCountryIso2(country);
    if (!targetIso2) return null;
    let matches = Array.from(options).filter(option => normalizeIso2(option.value) === targetIso2);
    return 1 === matches.length ? matches[0] : null
  } catch {
    return null
  }
}
function getFieldLabel(field) {
  let labelElement = field.querySelector(".control-label.field-title, [class='control-label field-title'], label");
  return String(labelElement?.textContent ?? "").replace(/\s*\*\s*$/, "").trim()
}
function findFieldByLabel(container, label) {
  let fields = Array.from(container.querySelectorAll(".form-field"));
  return fields.find(field => normalizeHrmdirectCountry(getFieldLabel(field)) === normalizeHrmdirectCountry(label)) ?? null
}
function hasFullCountryOptions(select) {
  try {
    let iso2Codes = new Set(Array.from(select.options).map(option => normalizeIso2(option.value)).filter(code => !!code));
    return iso2Codes.size >= MIN_COUNTRY_OPTION_COUNT
  } catch {
    return false
  }
}
function hasStateProvinceSibling(select) {
  let formField = select.closest(".form-field"),
    section = formField?.closest(".section-container");
  return !!formField
    && !!section
    && Array.from(section.querySelectorAll(".form-field"))
      .some(field => "state or province" === normalizeHrmdirectCountry(getFieldLabel(field)))
}
function getSectionContainer(element) {
  return element?.closest?.(".section-container") ?? null
}
function isHrmdirectMainCountrySelect(element) {
  if (!element || "SELECT" !== element.tagName || (0, _referenceFields.isInsideHrmdirectReferenceSection)(element)) return false;
  let select = element;
  if ("function" != typeof select.closest || "function" != typeof select.getAttribute) return false;
  let formField = select.closest(".form-field"),
    sectionForm = select.closest("form.section-form");
  return !!(formField
    && sectionForm
    && "country" === normalizeHrmdirectCountry(getFieldLabel(formField))
    && select.classList?.contains("field-dropdown")
    && "true" === select.getAttribute("data-dynamic")
    && hasStateProvinceSibling(select)
    && hasFullCountryOptions(select))
}
function findHrmdirectMainCountrySelect(root = document) {
  let form = root.querySelector("form.section-form");
  if (!form) return null;
  let candidates = Array.from(form.querySelectorAll('select.field-dropdown[data-dynamic="true"]'))
    .filter(isHrmdirectMainCountrySelect);
  return 1 === candidates.length ? candidates[0] : null
}
function setSelectedIndex(select, index) {
  select.selectedIndex = index,
    Array.from(select.options).forEach((option, optionIndex) => {
      option.selected = optionIndex === index
    })
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", { bubbles: true })),
    element.dispatchEvent(new Event("change", { bubbles: true }))
}
function restoreSelection(select, originalSelection) {
  if (!select) return false;
  try {
    let options = Array.from(select.options),
      matchingIndexes = options.reduce(
        (indexes, option, optionIndex) => (option.value === originalSelection.value && indexes.push(optionIndex),
          indexes),
        []
      );
    if (1 !== matchingIndexes.length) return false;
    let matchIndex = matchingIndexes[0];
    return setSelectedIndex(select, matchIndex),
      dispatchInputAndChange(select),
      getSelectedIso2(select) === normalizeIso2(originalSelection.value)
  } catch {
    return false
  }
}
function restoreOriginalSelection(select, originalSelection) {
  let restored = restoreSelection(select, originalSelection);
  return restored || console.warn("[HRMDirect Country] unable to restore original semantic selection"),
    restored
}
function getSelectedIso2(select) {
  try {
    let selectedOption = Array.from(select.options)[select.selectedIndex];
    if (!selectedOption || !selectedOption.selected || selectedOption.value !== select.value) return null;
    return normalizeIso2(selectedOption.value)
  } catch {
    return null
  }
}
async function fillHrmdirectCountry(select, country, getCurrentSelect = () => select, pollOptions = {}) {
  let options;
  try {
    options = Array.from(select.options)
  } catch {
    return { committed: false, countryIso2: null }
  }
  let targetOption = resolveHrmdirectCountryOption(options, country),
    targetIso2 = targetOption ? normalizeIso2(targetOption.value) : null;
  if (!targetOption || !targetIso2) return { committed: false, countryIso2: null };
  let targetIndex = options.indexOf(targetOption);
  if (targetIndex < 0) return { committed: false, countryIso2: targetIso2 };
  let originalOption = options[select.selectedIndex],
    originalSelection = { value: originalOption?.value ?? select.value },
    originalIso2 = normalizeIso2(originalSelection.value);
  try {
    if (getSelectedIso2(select) === targetIso2) {
      let latestSelect = getCurrentSelect();
      return {
        committed: !!(latestSelect && getSelectedIso2(latestSelect) === targetIso2),
        countryIso2: targetIso2,
        dependentCountryIso2: targetIso2
      }
    }
    setSelectedIndex(select, targetIndex),
      dispatchInputAndChange(select);
    let pollCount = pollOptions.pollCount ?? COUNTRY_COMMIT_POLL_COUNT,
      pollMs = pollOptions.pollMs ?? COUNTRY_COMMIT_POLL_MS,
      requiredStableCount = Math.min(2, Math.max(1, pollCount)),
      stableCount = 0,
      currentSelect = null;
    for (let i = 0; i < pollCount; i++)
      if (pollMs > 0 && await new Promise(resolve => setTimeout(resolve, pollMs)),
        (currentSelect = getCurrentSelect()) && getSelectedIso2(currentSelect) === targetIso2) {
        if (++stableCount >= requiredStableCount) return { committed: true, countryIso2: targetIso2, dependentCountryIso2: targetIso2 }
      } else stableCount = 0;
    let rolledBack = restoreOriginalSelection(currentSelect, originalSelection);
    return {
      committed: false,
      countryIso2: targetIso2,
      dependentCountryIso2: rolledBack ? originalIso2 : null,
      failureReason: rolledBack ? "commit-rejected" : "rollback-failed"
    }
  } catch {
    let fallbackSelect = null;
    try {
      fallbackSelect = getCurrentSelect()
    } catch {}
    let rolledBackAfterError = restoreOriginalSelection(fallbackSelect, originalSelection);
    return {
      committed: false,
      countryIso2: targetIso2,
      dependentCountryIso2: rolledBackAfterError ? originalIso2 : null,
      failureReason: rolledBackAfterError ? "commit-rejected" : "rollback-failed"
    }
  }
}
function findStateProvinceControl(root) {
  let countrySelect = findHrmdirectMainCountrySelect(root),
    section = getSectionContainer(countrySelect);
  if (!section) return null;
  let stateField = findFieldByLabel(section, "State or Province");
  return stateField?.querySelector("select.field-dropdown, select, input[type='text'], input:not([type])") ?? null
}
function getOptionCountryAttribute(option) {
  let countryAttribute = option.getAttribute?.("data-country")
    ?? option.getAttribute?.("data-country-code")
    ?? option.getAttribute?.("data-group");
  return normalizeIso2(countryAttribute)
}
function getOptionCountry(option) {
  let attributeCountry = getOptionCountryAttribute(option);
  if ("US" === attributeCountry || "CA" === attributeCountry) return attributeCountry;
  let optionValue = String(option.value ?? "").trim().toUpperCase(),
    prefixCountry = /^(US|CA)[-_]/.exec(optionValue)?.[1];
  return "US" === prefixCountry || "CA" === prefixCountry
    ? prefixCountry
    : US_STATE_CODES.has(optionValue) ? "US" : CA_PROVINCE_CODES.has(optionValue) ? "CA" : null
}
function areStateOptionsForCountry(select, countryIso2) {
  if (!select.isConnected) return false;
  let options = Array.from(select.options).filter(option => "" !== String(option.value ?? "").trim());
  return 0 !== options.length && options.every(option => getOptionCountry(option) === countryIso2)
}
function getControlSignature(control) {
  if ("SELECT" === control.tagName)
    try {
      return`select:${Array.from(control.options).map(option => `${option.value}:${option.textContent ?? ""}`).join("|")}`
    } catch {
      return "select:unreadable"
    }
  return`${control.tagName}:${control.type ?? ""}`
}
async function waitForHrmdirectStateProvince(country, previousControl = null, root = document, waitOptions = {}) {
  let countryIso2 = normalizeIso2(country);
  if (!countryIso2) return false;
  let maxAttempts = waitOptions.maxAttempts ?? STATE_PROVINCE_MAX_ATTEMPTS,
    pollMs = waitOptions.pollMs ?? STATE_PROVINCE_POLL_MS,
    stablePolls = Math.max(1, waitOptions.stablePolls ?? STATE_PROVINCE_STABLE_POLLS),
    lastSignature = "",
    stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let control = findStateProvinceControl(root),
      previousWasSelect = previousControl?.tagName === "SELECT",
      isReady = "US" === countryIso2 || "CA" === countryIso2
        ? control?.tagName === "SELECT" && areStateOptionsForCountry(control, countryIso2)
        : !!(control
          && (!previousWasSelect || control !== previousControl)
          && control.isConnected
          && "INPUT" === control.tagName
          && ["", "text"].includes(String(control.type ?? "").toLowerCase()));
    if (isReady && control) {
      let signature = getControlSignature(control);
      if (stableCount = signature === lastSignature ? stableCount + 1 : 1,
        lastSignature = signature,
        stableCount >= stablePolls) return true
    } else stableCount = 0, lastSignature = "";
    attempt + 1 < maxAttempts && pollMs > 0 && await new Promise(resolve => setTimeout(resolve, pollMs))
  }
  return false
}
function getHrmdirectStateProvinceControl(root = document) {
  return findStateProvinceControl(root)
}
async function prefillHrmdirectCountry(country, root = document) {
  let countrySelect = findHrmdirectMainCountrySelect(root);
  return countrySelect
    ? fillHrmdirectCountry(countrySelect, country, () => findHrmdirectMainCountrySelect(root))
    : { committed: false, countryIso2: null }
}
async function runHrmdirectCountryPrefill(deps) {
  await deps.reinitialize();
  try {
    let autofillInfo = await deps.fetchAutofillInfo(),
      country = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      initialStateControl = deps.getStateProvinceControl?.() ?? null,
      prefillResult = await deps.prefillCountry(country),
      dependentCountryIso2 = prefillResult.dependentCountryIso2 ?? (prefillResult.committed ? prefillResult.countryIso2 : null),
      dependentsSettled = !!dependentCountryIso2 && (await deps.waitForStateProvince?.(dependentCountryIso2, initialStateControl) ?? true);
    return {
      country: country,
      countryIso2: prefillResult.countryIso2,
      committed: prefillResult.committed,
      dependentsSettled: dependentsSettled,
      dependentCountryIso2: dependentCountryIso2,
      failureReason: prefillResult.failureReason
    }
  } catch {
    return { country: null, countryIso2: null, committed: false, dependentsSettled: false }
  }
}
function partitionHrmdirectCountryRules(rules, countryResult) {
  let countryRules = rules.filter(rule => isHrmdirectMainCountrySelect(rule.$input));
  if (0 === countryRules.length)
    return {
      discovery: "none",
      mainCountryRules: [],
      deferredDependentRules: [],
      regularRules: rules
    };
  if (countryRules.length > 1)
    return {
      discovery: "ambiguous",
      mainCountryRules: countryRules,
      deferredDependentRules: [],
      regularRules: rules.filter(rule => !countryRules.includes(rule))
    };
  let mainCountryRule = countryRules[0],
    countrySection = getSectionContainer(mainCountryRule.$input),
    dependentRules = countryResult.dependentsSettled
      ? []
      : rules.filter(rule => rule !== mainCountryRule
        && "state or province" === normalizeHrmdirectCountry(rule.label)
        && getSectionContainer(rule.$input) === countrySection);
  return {
    discovery: "stable",
    mainCountryRules: [mainCountryRule],
    deferredDependentRules: dependentRules,
    regularRules: rules.filter(rule => rule !== mainCountryRule && !dependentRules.includes(rule))
  }
}
function reconcileHrmdirectCountryProgress(countryRules, committed, progressTracker) {
  for (let rule of countryRules)
    committed ? progressTracker.updateFilledProgress(rule.label) : progressTracker.updateMissedProgress(rule.label)
}
