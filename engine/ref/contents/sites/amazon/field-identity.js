var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "assignAmazonFieldLabels", () => assignAmazonFieldLabels);
let labelStateByDocument = new WeakMap;
function normalizeLabelKey(text) {
  return text.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}\s]/gu, "").replace(/\s+/g, " ").toLowerCase().trim()
}
function getRuleControl(rule) {
  return rule?.$input || rule?.$checkboxs?.[0]
}
function assignAmazonFieldLabels(rules) {
  let ownerDocument = getRuleControl(rules[0])?.ownerDocument;
  if (!ownerDocument) return;
  let state = labelStateByDocument.get(ownerDocument);
  state
    || (state = {
      nodes: new WeakMap,
      scopes: new WeakMap,
      nextScope: 0,
      stable: new Map,
      reserved: new Map
    },
      labelStateByDocument.set(ownerDocument, state));
  let entries = rules.map(rule => {
      let control = getRuleControl(rule),
        scopeElement = control.form || control.closest(".question-form, .application-content") || ownerDocument.documentElement;
      state.scopes.has(scopeElement) || state.scopes.set(scopeElement, ++state.nextScope);
      let scopeId = state.scopes.get(scopeElement);
      state.reserved.has(scopeId) || state.reserved.set(scopeId, new Set);
      let reservedLabels = state.reserved.get(scopeId),
        labelId = rule.$label?.id?.trim() || "",
        identities = [
          control.id ? `id:${control.id}` : "",
          control.getAttribute("name") ? `name:${control.getAttribute("name")}` : ""
        ].filter(Boolean),
        keys = identities.map(identity => JSON.stringify([scopeId, control.tagName, control.getAttribute("type"), identity, rule.label]));
      labelId && keys.push(JSON.stringify([scopeId, "label", labelId, rule.label]));
      let nextSibling = control.nextElementSibling,
        select2Label = nextSibling?.matches(".select2")
          ? nextSibling.querySelector(".select2-selection")?.getAttribute("aria-label")?.trim()
          : "",
        identityValues = [control.getAttribute("name"), control.id, labelId],
        suffix = control.getAttribute("aria-label")?.trim()
          || control.getAttribute("placeholder")?.trim()
          || select2Label
          || control.getAttribute("name")?.trim()
          || control.id
          || labelId
          || "field";
      return {
        rule: rule,
        control: control,
        keys: keys,
        base: rule.label,
        suffix: suffix,
        reserved: reservedLabels,
        identityValues: identityValues
      }
    }),
    keyCounts = new Map,
    baseCounts = new Map;
  for (let entry of entries) {
    for (let key of entry.keys) keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
    baseCounts.set(
      normalizeLabelKey(entry.base),
      (baseCounts.get(normalizeLabelKey(entry.base)) || 0) + 1
    )
  }
  let usedLabels = new Set, pendingEntries = [];
  for (let entry of entries) {
    let previousAssignment = state.nodes.get(entry.control),
      stableLabels = new Set(entry.keys
        .filter(key => 1 === keyCounts.get(key))
        .map(uniqueKey => state.stable.get(uniqueKey))
        .filter(Boolean)),
      assignedLabel = previousAssignment?.base === entry.base
        ? previousAssignment.label
        : 1 === stableLabels.size ? [...stableLabels][0] : undefined;
    if (assignedLabel && !usedLabels.has(normalizeLabelKey(assignedLabel)))
      for (let entryKey of (entry.rule.label = assignedLabel,
        usedLabels.add(normalizeLabelKey(assignedLabel)),
        entry.reserved.add(normalizeLabelKey(assignedLabel)),
        state.nodes.set(entry.control, { base: entry.base, label: assignedLabel }),
        entry.keys))
        1 === keyCounts.get(entryKey) && state.stable.set(entryKey, assignedLabel);
    else pendingEntries.push(entry)
  }
  let baseLabels = new Set(entries.map(entry => normalizeLabelKey(entry.base)));
  for (let pendingEntry of pendingEntries) {
    let{ control: control, base: base } = pendingEntry,
      suffix = pendingEntry.suffix,
      duplicates = entries.filter(other => normalizeLabelKey(other.base) === normalizeLabelKey(base)
        && normalizeLabelKey(other.suffix) === normalizeLabelKey(suffix));
    if (duplicates.length > 1) {
      let distinguishingValue = pendingEntry.identityValues.filter(value => !!value?.trim())
        .find(candidateValue => 1 === duplicates.filter(duplicate => duplicate.identityValues.some(identityValue => identityValue && normalizeLabelKey(identityValue) === normalizeLabelKey(candidateValue))).length);
      distinguishingValue
        && normalizeLabelKey(distinguishingValue) !== normalizeLabelKey(suffix)
        && (suffix = `${suffix}; ${distinguishingValue}`)
    }
    let label = base;
    if ((baseCounts.get(normalizeLabelKey(base)) || 0) > 1
      || usedLabels.has(normalizeLabelKey(label))
      || pendingEntry.reserved.has(normalizeLabelKey(label))) {
      let labelWithSuffix = `${base} (${suffix})`;
      label = labelWithSuffix;
      let counter = 2;
      for (; usedLabels.has(normalizeLabelKey(label))
        || baseLabels.has(normalizeLabelKey(label))
        || pendingEntry.reserved.has(normalizeLabelKey(label));)
        label = `${labelWithSuffix} ${counter++}`
    }
    for (let entryKey of (pendingEntry.rule.label = label,
      usedLabels.add(normalizeLabelKey(label)),
      pendingEntry.reserved.add(normalizeLabelKey(label)),
      state.nodes.set(control, { base: base, label: label }),
      pendingEntry.keys))
      1 === keyCounts.get(entryKey) && state.stable.set(entryKey, label)
  }
}
