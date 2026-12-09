const labelStateByDocument = new WeakMap();
function normalizeLabelKey(text) {
  return text.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}\s]/gu, "").replace(/\s+/g, " ").toLowerCase().trim();
}
function getRuleControl(rule) {
  return rule?.$input || rule?.$checkboxs?.[0];
}
export function assignAmazonFieldLabels(rules) {
  const ownerDocument = getRuleControl(rules[0])?.ownerDocument;
  if (!ownerDocument) return;
  let state = labelStateByDocument.get(ownerDocument);
  if (!state) {
    state = {
      nodes: new WeakMap(),
      scopes: new WeakMap(),
      nextScope: 0,
      stable: new Map(),
      reserved: new Map()
    };
    labelStateByDocument.set(ownerDocument, state);
  }
  const entries = rules.map(rule => {
    const control = getRuleControl(rule);
    const scopeElement = control.form || control.closest(".question-form, .application-content") || ownerDocument.documentElement;
    if (!state.scopes.has(scopeElement)) state.scopes.set(scopeElement, ++state.nextScope);
    const scopeId = state.scopes.get(scopeElement);
    if (!state.reserved.has(scopeId)) state.reserved.set(scopeId, new Set());
    const reservedLabels = state.reserved.get(scopeId);
    const labelId = rule.$label?.id?.trim() || "";
    const identities = [control.id ? `id:${control.id}` : "", control.getAttribute("name") ? `name:${control.getAttribute("name")}` : ""].filter(Boolean);
    const keys = identities.map(identity => JSON.stringify([scopeId, control.tagName, control.getAttribute("type"), identity, rule.label]));
    if (labelId) keys.push(JSON.stringify([scopeId, "label", labelId, rule.label]));
    const nextSibling = control.nextElementSibling;
    const select2Label = nextSibling?.matches(".select2") ? nextSibling.querySelector(".select2-selection")?.getAttribute("aria-label")?.trim() : "";
    const identityValues = [control.getAttribute("name"), control.id, labelId];
    const suffix = control.getAttribute("aria-label")?.trim() || control.getAttribute("placeholder")?.trim() || select2Label || control.getAttribute("name")?.trim() || control.id || labelId || "field";
    return {
      rule,
      control,
      keys,
      base: rule.label,
      suffix,
      reserved: reservedLabels,
      identityValues
    };
  });
  const keyCounts = new Map();
  const baseCounts = new Map();
  for (const entry of entries) {
    for (const key of entry.keys) keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
    baseCounts.set(normalizeLabelKey(entry.base), (baseCounts.get(normalizeLabelKey(entry.base)) || 0) + 1);
  }
  const usedLabels = new Set();
  const pendingEntries = [];
  for (const entry of entries) {
    const previousAssignment = state.nodes.get(entry.control);
    const stableLabels = new Set(entry.keys.filter(key => keyCounts.get(key) === 1).map(uniqueKey => state.stable.get(uniqueKey)).filter(Boolean));
    const assignedLabel = previousAssignment?.base === entry.base ? previousAssignment.label : stableLabels.size === 1 ? [...stableLabels][0] : undefined;
    if (assignedLabel && !usedLabels.has(normalizeLabelKey(assignedLabel))) {
      for (const entryKey of (entry.rule.label = assignedLabel, usedLabels.add(normalizeLabelKey(assignedLabel)), entry.reserved.add(normalizeLabelKey(assignedLabel)), state.nodes.set(entry.control, {
        base: entry.base,
        label: assignedLabel
      }), entry.keys)) if (keyCounts.get(entryKey) === 1) state.stable.set(entryKey, assignedLabel);
    } else pendingEntries.push(entry);
  }
  const baseLabels = new Set(entries.map(entry => normalizeLabelKey(entry.base)));
  for (const pendingEntry of pendingEntries) {
    const {
      control,
      base
    } = pendingEntry;
    let suffix = pendingEntry.suffix;
    const duplicates = entries.filter(other => normalizeLabelKey(other.base) === normalizeLabelKey(base) && normalizeLabelKey(other.suffix) === normalizeLabelKey(suffix));
    if (duplicates.length > 1) {
      const distinguishingValue = pendingEntry.identityValues.filter(value => !!value?.trim()).find(candidateValue => duplicates.filter(duplicate => duplicate.identityValues.some(identityValue => identityValue && normalizeLabelKey(identityValue) === normalizeLabelKey(candidateValue))).length === 1);
      if (distinguishingValue && normalizeLabelKey(distinguishingValue) !== normalizeLabelKey(suffix)) suffix = `${suffix}; ${distinguishingValue}`;
    }
    let label = base;
    if ((baseCounts.get(normalizeLabelKey(base)) || 0) > 1 || usedLabels.has(normalizeLabelKey(label)) || pendingEntry.reserved.has(normalizeLabelKey(label))) {
      const labelWithSuffix = `${base} (${suffix})`;
      label = labelWithSuffix;
      let counter = 2;
      while (usedLabels.has(normalizeLabelKey(label)) || baseLabels.has(normalizeLabelKey(label)) || pendingEntry.reserved.has(normalizeLabelKey(label))) label = `${labelWithSuffix} ${counter++}`;
    }
    for (const entryKey of (pendingEntry.rule.label = label, usedLabels.add(normalizeLabelKey(label)), pendingEntry.reserved.add(normalizeLabelKey(label)), state.nodes.set(control, {
      base,
      label
    }), pendingEntry.keys)) if (keyCounts.get(entryKey) === 1) state.stable.set(entryKey, label);
  }
}
