var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "filterRulesByLabel", () => filterRulesByLabel);
let normalizeLabel = label => label.normalize("NFKC").replace(/[^\p{L}\p{N}+#$\u20ac\u00a3\u00a5%]/gu, "").toLowerCase();
function filterRulesByLabel(rules, labels) {
  let excludedLabels = new Set(labels.map(normalizeLabel));
  return rules.filter(rule => !excludedLabels.has(normalizeLabel(rule.label)))
}
