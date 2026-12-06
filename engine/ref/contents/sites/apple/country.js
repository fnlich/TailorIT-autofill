var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeAppleCountry", () => normalizeAppleCountry),
  parcelHelpers.export(
    exports,
    "resolveAppleCountryDefinition",
    () => resolveAppleCountryDefinition
  ),
  parcelHelpers.export(exports, "resolveAppleCountryOption", () => resolveAppleCountryOption),
  parcelHelpers.export(exports, "isMainAppleCountrySelect", () => isMainAppleCountrySelect),
  parcelHelpers.export(exports, "findMainAppleCountrySelect", () => findMainAppleCountrySelect),
  parcelHelpers.export(exports, "isMainAppleCountryRule", () => isMainAppleCountryRule),
  parcelHelpers.export(
    exports,
    "isAppleCountryDependentRule",
    () => isAppleCountryDependentRule
  ),
  parcelHelpers.export(
    exports,
    "captureAppleDependentSnapshot",
    () => captureAppleDependentSnapshot
  ),
  parcelHelpers.export(
    exports,
    "waitForAppleCountryDependents",
    () => waitForAppleCountryDependents
  ),
  parcelHelpers.export(exports, "prefillAppleCountry", () => prefillAppleCountry);
var _country = require("~constants/country"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _delay = require("~utils/delay");
let COUNTRY_ALIASES = {
    us: ["usa", "united states of america"],
    ca: [],
    gb: ["uk", "gbr", "great britain"]
  },
  APPLE_COUNTRY_DEFINITIONS = (0, _country.COUNTRY_OPTIONS).map(({ code: code, label: label, value: value }) => ({
    code: code.toLowerCase(),
    label: label,
    value: value,
    aliases: COUNTRY_ALIASES[code.toLowerCase()] ?? []
  })),
  MAIN_COUNTRY_SELECT_SELECTOR = 'select[name="Country/Region"]',
  DEPENDENT_CONTROL_SELECTOR = "select[name], select[id], input[name], input[id], textarea[name], textarea[id]",
  COUNTRY_DEPENDENT_FIELD_PATTERN = /(^|[\s[\]_.:/-])(state|province|region|city|postal(?:code)?|zip(?:code)?)(?=$|[\s[\]_.:/-])/i,
  NON_DEPENDENT_FIELD_PATTERN = /(phone|mobile|citizen|nationality|work.?authorization|education|school)/i,
  nodeIdentities = new WeakMap,
  nextNodeIdentity = 1;
function normalizeAppleCountry(country) {
  return String(country ?? "")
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
function getCountryTerms(definition) {
  return new Set([definition.code, definition.label, definition.value, ...definition.aliases].map(normalizeAppleCountry)
    .filter(Boolean))
}
function resolveAppleCountryDefinition(country) {
  let normalizedCountry = normalizeAppleCountry(country);
  if (!normalizedCountry) return null;
  let matchedDefinitions = APPLE_COUNTRY_DEFINITIONS.filter(definition => getCountryTerms(definition).has(normalizedCountry));
  return 1 === matchedDefinitions.length ? matchedDefinitions[0] : null
}
function resolveAppleCountryTerms(country) {
  let definition = resolveAppleCountryDefinition(country);
  return definition ? getCountryTerms(definition) : new Set
}
function resolveAppleCountryOption(options, country) {
  let countryTerms = resolveAppleCountryTerms(country);
  if (0 === countryTerms.size) return null;
  let matchedOptions = Array.from(options)
    .filter(option => {
      let normalizedText = normalizeAppleCountry(option.text || option.textContent),
        normalizedValue = normalizeAppleCountry(option.value);
      return countryTerms.has(normalizedText) || countryTerms.has(normalizedValue)
    });
  return 1 === matchedOptions.length ? matchedOptions[0] : null
}
function findAppleCountryOptions(options, country) {
  let countryTerms = resolveAppleCountryTerms(country);
  return 0 === countryTerms.size
    ? []
    : Array.from(options)
      .filter(option => {
        let normalizedText = normalizeAppleCountry(option.text || option.textContent),
          normalizedValue = normalizeAppleCountry(option.value);
        return countryTerms.has(normalizedText) || countryTerms.has(normalizedValue)
      })
}
function getControlLabelText(control) {
  let ariaLabel = control.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;
  let labelledBy = control.getAttribute("aria-labelledby");
  if (labelledBy) {
    let labelledByText = labelledBy
      .split(/\s+/)
      .map(labelId => document.getElementById(labelId)?.textContent ?? "")
      .join(" ")
      .trim();
    if (labelledByText) return labelledByText
  }
  let labelsText = Array.from(control.labels ?? []).map(label => label.textContent ?? "").join(" ").trim();
  return labelsText
    || (control.closest(".form-dropdown, .form-textbox")?.querySelector(".form-dropdown-label, .form-textbox-label, label")?.textContent?.trim()
      ?? "")
}
function isMainAppleCountrySelect(element) {
  if (!element || "SELECT" !== element.tagName) return false;
  let select = element;
  return "Country/Region" === select.getAttribute("name")
    && "country region" === normalizeAppleCountry(getControlLabelText(select))
}
function findMainAppleCountrySelects(root) {
  let profileForm = root.querySelector?.("#apply-profileInformation-form");
  return Array.from(root.querySelectorAll(MAIN_COUNTRY_SELECT_SELECTOR))
    .filter(select => isMainAppleCountrySelect(select) && isElementVisible(select) && (!profileForm || profileForm.contains(select)))
}
function isElementVisible(element) {
  if (false === element.isConnected) return false;
  let current = element;
  for (; current;) {
    let htmlElement = current;
    if (htmlElement.hidden
      || htmlElement.inert
      || null !== current.getAttribute("hidden")
      || "true" === current.getAttribute("aria-hidden")
      || null !== current.getAttribute("inert"))
      return false;
    let computedStyle = "undefined" != typeof window && "function" == typeof window.getComputedStyle ? window.getComputedStyle(current) : null;
    if (computedStyle?.display === "none"
      || computedStyle?.visibility === "hidden"
      || htmlElement.style?.display === "none"
      || htmlElement.style?.visibility === "hidden")
      return false;
    current = current.parentElement
  }
  return true
}
function findMainAppleCountrySelect(root = document) {
  let countrySelects = findMainAppleCountrySelects(root);
  return 1 === countrySelects.length ? countrySelects[0] : null
}
function isMainAppleCountryRule(rule) {
  return isMainAppleCountrySelect(rule?.$input)
}
function getControlIdentity(control) {
  let name = control.getAttribute("name") ?? "",
    id = control.getAttribute("id") ?? "",
    addressContainerId = control.closest?.("[data-address-type], [id*='address'], [class*='address']")?.getAttribute("id") ?? "";
  return [control.tagName, name, id, addressContainerId].join(":")
}
function isCountryDependentControl(control) {
  if (!control || "function" != typeof control.getAttribute) return false;
  let nameAndId = [control.getAttribute("name") ?? "", control.getAttribute("id") ?? ""].join(" ");
  return !NON_DEPENDENT_FIELD_PATTERN.test(nameAndId) && COUNTRY_DEPENDENT_FIELD_PATTERN.test(nameAndId)
}
function isAppleCountryDependentRule(rule) {
  return isCountryDependentControl(rule?.$input)
}
function getNodeIdentity(node) {
  let existingIdentity = nodeIdentities.get(node);
  if (existingIdentity) return existingIdentity;
  let newIdentity = nextNodeIdentity++;
  return nodeIdentities.set(node, newIdentity), newIdentity
}
function isControlShown(control) {
  return !(control.hidden
    || "true" === control.getAttribute("aria-hidden")
    || control.style?.display === "none"
    || control.style?.visibility === "hidden")
}
function hasNoCountryDependents(root) {
  let rootElement = root;
  if (rootElement.getAttribute?.("data-country-no-dependents") === "true") return true;
  let countrySelect = findMainAppleCountrySelect(root);
  return !(countrySelect?.getAttribute("data-country-no-dependents") !== "true"
    && countrySelect?.closest?.("form, [data-country-no-dependents]")
      ?.getAttribute("data-country-no-dependents") !== "true")
}
function captureAppleDependentSnapshot(root = document) {
  let controls = Array
    .from(root.querySelectorAll(DEPENDENT_CONTROL_SELECTOR))
    .filter(isCountryDependentControl)
    .map(control => {
      let formControl = control,
        options = "SELECT" === control.tagName
          ? Array.from(control.options)
            .map(option => ({
              value: option.value,
              normalizedText: normalizeAppleCountry(option.text || option.textContent),
              selected: option.selected
            }))
          : [];
      return {
        identity: getControlIdentity(control),
        nodeIdentity: getNodeIdentity(control),
        tagName: control.tagName,
        visible: isControlShown(control),
        disabled: !!formControl.disabled,
        options: options
      }
    })
    .sort((controlA, controlB) => controlA.identity.localeCompare(controlB.identity));
  return {
    controls: controls,
    noDependentTerminal: 0 === controls.length && hasNoCountryDependents(root)
  }
}
function serializeSnapshot(snapshot) {
  return JSON.stringify(snapshot.controls.map(({ identity: identity, tagName: tagName, visible: visible, disabled: disabled, options: options }) => ({
    identity: identity,
    tagName: tagName,
    visible: visible,
    disabled: disabled,
    options: options
  })))
}
function serializeSnapshotStructure(snapshot) {
  return JSON.stringify(snapshot.controls.map(({ identity: identity, tagName: tagName, visible: visible, disabled: disabled, options: options }) => ({
    identity: identity,
    tagName: tagName,
    visible: visible,
    disabled: disabled,
    options: options.map(({ value: value, normalizedText: normalizedText }) => ({ value: value, normalizedText: normalizedText }))
  })))
}
function serializeFullSnapshot(snapshot) {
  return JSON.stringify(snapshot)
}
function hasNodeIdentityChanged(baseline, currentSnapshot) {
  return baseline.controls.length !== currentSnapshot.controls.length
    || currentSnapshot.controls.some((control, index) => control.nodeIdentity !== baseline.controls[index]?.nodeIdentity)
}
function serializeControlOptions(control) {
  return JSON.stringify(control.options.map(({ value: value, normalizedText: normalizedText }) => ({ value: value, normalizedText: normalizedText })))
}
function haveDependentsChanged(baseline, currentSnapshot) {
  let baselineSelects = baseline.controls.filter(control => "SELECT" === control.tagName);
  return 0 === baselineSelects.length
    ? serializeSnapshotStructure(currentSnapshot) !== serializeSnapshotStructure(baseline)
      || hasNodeIdentityChanged(baseline, currentSnapshot)
    : baselineSelects.every(baselineSelect => {
      let matchingControls = currentSnapshot.controls.filter(candidate => candidate.identity === baselineSelect.identity);
      if (1 !== matchingControls.length) return false;
      let currentSelect = matchingControls[0];
      return serializeControlOptions(currentSelect) !== serializeControlOptions(baselineSelect)
    })
}
async function waitForAppleCountryDependents(baseline, expectation, root = document, options = {}) {
  let maxAttempts = Math.max(1, options.maxAttempts ?? 10),
    pollMs = Math.max(0, options.pollMs ?? 50),
    baselineSignature = serializeSnapshot(baseline),
    lastStableSignature = null,
    stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    (attempt > 0 || pollMs > 0) && await (0, _delay.delay)(pollMs),
      options.checkpoint?.();
    let snapshot = captureAppleDependentSnapshot(root),
      signature = serializeSnapshot(snapshot),
      isNoDependentTerminal = 0 === baseline.controls.length && 0 === snapshot.controls.length && snapshot.noDependentTerminal,
      isExpectedState = isNoDependentTerminal
        || snapshot.controls.length > 0
          && ("changed" === expectation ? haveDependentsChanged(baseline, snapshot) : signature === baselineSignature);
    if (!isExpectedState) {
      lastStableSignature = null, stableCount = 0;
      continue
    }
    let fullSignature = serializeFullSnapshot(snapshot);
    if (fullSignature === lastStableSignature) {
      if (++stableCount >= 1) return true
    } else lastStableSignature = fullSignature, stableCount = 0
  }
  return false
}
function isAppleCountrySelected(select, country) {
  let options = Array.from(select.options),
    matchedOption = resolveAppleCountryOption(options, country);
  if (!matchedOption) return false;
  let optionIndex = options.indexOf(matchedOption);
  return optionIndex >= 0
    && select.selectedIndex === optionIndex
    && select.value === options[optionIndex].value
    && options[optionIndex].selected
}
function selectOptionByIndex(select, optionIndex) {
  let options = Array.from(select.options);
  select.value = options[optionIndex].value,
    select.selectedIndex = optionIndex,
    options.forEach((option, index) => {
      option.selected = index === optionIndex
    }),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    select.dispatchEvent(new Event("input", { bubbles: true }))
}
function captureSelectedOption(select) {
  let selectedOption = select.options[select.selectedIndex];
  return selectedOption
    ? {
      value: selectedOption.value,
      normalizedText: normalizeAppleCountry(selectedOption.text || selectedOption.textContent)
    }
    : null
}
function findOptionIndex(select, optionSnapshot) {
  let options = Array.from(select.options);
  if (optionSnapshot.value) {
    let valueMatchIndexes = options.reduce(
      (indexes, option, index) => (option.value === optionSnapshot.value && indexes.push(index),
        indexes),
      []
    );
    if (1 === valueMatchIndexes.length) return valueMatchIndexes[0]
  }
  let textMatchIndexes = options.reduce(
    (textIndexes, candidate, candidateIndex) => (normalizeAppleCountry(candidate.text || candidate.textContent) === optionSnapshot.normalizedText
      && textIndexes.push(candidateIndex),
      textIndexes),
    []
  );
  return 1 === textMatchIndexes.length ? textMatchIndexes[0] : -1
}
function isOptionSnapshotSelected(select, optionSnapshot) {
  let optionIndex = findOptionIndex(select, optionSnapshot);
  return !(optionIndex < 0)
    && select.selectedIndex === optionIndex
    && select.value === select.options[optionIndex].value
    && select.options[optionIndex].selected
}
async function rollbackAppleCountry(previousSelection, root, fallbackSelect, maxAttempts, pollMs, checkpoint) {
  if (!previousSelection) return false;
  let select = findMainAppleCountrySelect(root) ?? fallbackSelect,
    optionIndex = findOptionIndex(select, previousSelection);
  if (optionIndex < 0) return false;
  selectOptionByIndex(select, optionIndex);
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    (attempt > 0 || pollMs > 0) && await (0, _delay.delay)(pollMs),
      checkpoint?.();
    let currentSelect = findMainAppleCountrySelect(root);
    if (currentSelect && isOptionSnapshotSelected(currentSelect, previousSelection)) {
      if (++stableCount >= Math.min(2, maxAttempts)) return true
    } else stableCount = 0
  }
  return false
}
function createPrefillResult(discovery, dependentBaseline, overrides = {}) {
  return {
    discovery: discovery,
    committed: false,
    dependentsSettled: false,
    dependentBaseline: dependentBaseline,
    dependentExpectation: "current",
    changed: false,
    ...overrides
  }
}
async function prefillAppleCountry(autofillInfo, root = document, options = {}) {
  let countrySelects = findMainAppleCountrySelects(root),
    discovery = 0 === countrySelects.length ? "missing" : 1 === countrySelects.length ? "unique" : "ambiguous",
    dependentBaseline = options.dependentBaseline ?? captureAppleDependentSnapshot(root),
    maxAttempts = Math.max(1, options.maxAttempts ?? 10),
    pollMs = Math.max(0, options.pollMs ?? 50);
  if ("unique" !== discovery)
    return console.warn("missing" === discovery
      ? "[Apple][Country] skipped: main geographic Country select is missing"
      : "[Apple][Country] skipped: main geographic Country select is ambiguous"),
      createPrefillResult(discovery, dependentBaseline);
  let countrySelect = countrySelects[0],
    autofillCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo),
    countryDefinition = resolveAppleCountryDefinition(autofillCountry);
  if (!normalizeAppleCountry(autofillCountry))
    return console.warn("[Apple][Country] skipped: fresh AFI country is empty"),
      createPrefillResult(discovery, dependentBaseline, {
        failureReason: "country-empty",
        dependentsSettled: await waitForAppleCountryDependents(
          dependentBaseline,
          "current",
          root,
          { maxAttempts: maxAttempts, pollMs: pollMs, checkpoint: options.checkpoint }
        )
      });
  if (!countryDefinition)
    return console.warn("[Apple][Country] skipped: fresh AFI country is unresolved"),
      createPrefillResult(discovery, dependentBaseline, {
        failureReason: "country-unresolved",
        dependentsSettled: await waitForAppleCountryDependents(
          dependentBaseline,
          "current",
          root,
          { maxAttempts: maxAttempts, pollMs: pollMs, checkpoint: options.checkpoint }
        )
      });
  let selectOptions = Array.from(countrySelect.options),
    matchedOptions = findAppleCountryOptions(selectOptions, countryDefinition.code);
  if (1 !== matchedOptions.length) {
    let isAmbiguous = matchedOptions.length > 1;
    return console.warn(isAmbiguous
      ? "[Apple][Country] skipped: live option match is ambiguous"
      : "[Apple][Country] skipped: no exact live option match"),
      createPrefillResult(discovery, dependentBaseline, {
        failureReason: isAmbiguous ? "option-ambiguous" : "option-unmatched",
        dependentsSettled: await waitForAppleCountryDependents(
          dependentBaseline,
          "current",
          root,
          { maxAttempts: maxAttempts, pollMs: pollMs, checkpoint: options.checkpoint }
        )
      })
  }
  let targetOption = matchedOptions[0];
  if (isAppleCountrySelected(countrySelect, countryDefinition.code))
    return createPrefillResult(discovery, dependentBaseline, {
      committed: true,
      dependentsSettled: await waitForAppleCountryDependents(
        dependentBaseline,
        "current",
        root,
        { maxAttempts: maxAttempts, pollMs: pollMs, checkpoint: options.checkpoint }
      )
    });
  let targetIndex = selectOptions.indexOf(targetOption),
    previousSelection = captureSelectedOption(countrySelect);
  if (targetIndex < 0 || !previousSelection) return createPrefillResult(discovery, dependentBaseline, { failureReason: "option-unmatched" });
  options.checkpoint?.(),
    selectOptionByIndex(countrySelect, targetIndex);
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    (attempt > 0 || pollMs > 0) && await (0, _delay.delay)(pollMs),
      options.checkpoint?.();
    let currentSelect = findMainAppleCountrySelect(root);
    if (currentSelect && isAppleCountrySelected(currentSelect, countryDefinition.code)) {
      if (++stableCount >= Math.min(2, maxAttempts))
        return createPrefillResult(discovery, dependentBaseline, {
          committed: true,
          changed: true,
          dependentExpectation: "changed",
          dependentsSettled: await waitForAppleCountryDependents(
            dependentBaseline,
            "changed",
            root,
            { maxAttempts: maxAttempts, pollMs: pollMs, checkpoint: options.checkpoint }
          )
        })
    } else stableCount = 0
  }
  options.checkpoint?.();
  let rollbackSucceeded = await rollbackAppleCountry(
    previousSelection,
    root,
    countrySelect,
    maxAttempts,
    pollMs,
    options.checkpoint
  );
  if (!rollbackSucceeded)
    return console.warn("[Apple][Country] failed: committed state did not stabilize; rollback failed"),
      createPrefillResult(
        discovery,
        dependentBaseline,
        { changed: true, failureReason: "rollback-failed", rollbackSucceeded: false }
      );
  let dependentsSettled = await waitForAppleCountryDependents(
    dependentBaseline,
    "rollback",
    root,
    { maxAttempts: maxAttempts, pollMs: pollMs, checkpoint: options.checkpoint }
  );
  return console.warn("[Apple][Country] failed: committed state did not stabilize; selection restored"),
    createPrefillResult(discovery, dependentBaseline, {
      changed: true,
      dependentExpectation: "rollback",
      dependentsSettled: dependentsSettled,
      failureReason: "commit-rejected",
      rollbackSucceeded: true
    })
}
