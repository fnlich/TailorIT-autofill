const normalizeLabel = label => label.normalize("NFKC").replace(/[^\p{L}\p{N}+#$\u20ac\u00a3\u00a5%]/gu, "").toLowerCase();
export function filterRulesByLabel(rules, labels) {
  const excludedLabels = new Set(labels.map(normalizeLabel));
  return rules.filter(rule => !excludedLabels.has(normalizeLabel(rule.label)));
}
