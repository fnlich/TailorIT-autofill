function normalizeLabel(text) {
  return String(text ?? "").toLowerCase().replace(/[:*]/g, "").replace(/\s+/g, " ").trim();
}
function getRuleSignature(rule) {
  const input = rule.$input;
  return normalizeLabel([rule.label, input?.id, input?.name, input?.getAttribute?.("id"), input?.getAttribute?.("name")].join(" "));
}
function isCountryRule(rule) {
  const signature = getRuleSignature(rule);
  return /\bcountry\b/.test(signature) && !/\bstate\b/.test(signature) && !/\bprovince\b/.test(signature);
}
function isStateRule(rule) {
  const signature = getRuleSignature(rule);
  return /\bstate\b/.test(signature) || /\bprovince\b/.test(signature) || /\bhome_state\b/.test(signature);
}
function isCityRule(rule) {
  const signature = getRuleSignature(rule);
  return /\bcity\b/.test(signature) || /\bhome_city\b/.test(signature);
}
function getContactRulePriority(rule) {
  return isCountryRule(rule) ? 0 : isStateRule(rule) ? 1 : 2;
}
export function orderJobScoreContactRules(rules) {
  return rules.map((rule, index) => ({
    index,
    priority: getContactRulePriority(rule),
    rule
  })).sort((left, right) => left.priority - right.priority || left.index - right.index).map(({
    rule
  }) => rule);
}
export function getJobScoreLocationRetryRules(rules) {
  return orderJobScoreContactRules(rules.filter(rule => isStateRule(rule) || isCityRule(rule)));
}
function isBlankAnswer(value) {
  return value == null || typeof value === "string" && value.trim() === "" || Array.isArray(value) && value.every(item => String(item ?? "").trim() === "");
}
export function applyJobScoreLocationFallbacks(regularAnswers, autofillInfo) {
  const result = {
    ...regularAnswers
  };
  const location = autofillInfo?.location ?? {};
  for (const [label, fallbackValue] of [["City:", location.city ?? autofillInfo?.city], ["State or Province:", location.state ?? autofillInfo?.state]]) {
    const existingKey = Object.keys(result).find(key => normalizeLabel(key) === normalizeLabel(label));
    const fallbackText = String(fallbackValue ?? "").trim();
    if (fallbackText && (!existingKey || isBlankAnswer(result[existingKey]))) result[existingKey || label] = fallbackText;
  }
  return result;
}
