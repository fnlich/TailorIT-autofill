import { BUILTIN_SITE_RULES } from "./builtin";
import { KILLSWITCH_BLOCKED, EMPTY_SITE_RULES } from "../../constants/core";
export { KILLSWITCH_BLOCKED };
const compareVersions = (versionA, versionB) => {
  const partsA = versionA.split(".").map(segmentA => parseInt(segmentA, 10) || 0);
  const partsB = versionB.split(".").map(segmentB => parseInt(segmentB, 10) || 0);
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
};
const createResolvedRules = (rules, source, ruleVersion) => ({
  source,
  ruleVersion,
  selector: tableKey => (rules.selectorTables[tableKey] ?? []).filter(selector => selector.trim() !== "").join(", "),
  selectorList: tableKey => (rules.selectorTables[tableKey] ?? []).filter(selector => selector.trim() !== ""),
  labelPatterns: patternKey => rules.labelPatterns[patternKey] ?? [],
  answerMap: mapKey => rules.answerMaps[mapKey] ?? null,
  param: (paramKey, fallback) => {
    const paramValue = rules.params[paramKey];
    return typeof paramValue === "number" && Number.isFinite(paramValue) && paramValue > 0 ? paramValue : fallback;
  }
});
export function resolveSiteRules(siteKey, payload, extensionVersion) {
  const builtinRules = BUILTIN_SITE_RULES[siteKey] ?? EMPTY_SITE_RULES;
  const remoteRules = payload?.sites?.[siteKey];
  if (!remoteRules) return createResolvedRules(builtinRules, "builtin", "builtin");
  if (remoteRules.minExtensionVersion && compareVersions(extensionVersion, remoteRules.minExtensionVersion) < 0) return createResolvedRules(builtinRules, "builtin_fallback", "builtin");
  const mergedRules = {
    selectorTables: {
      ...builtinRules.selectorTables,
      ...remoteRules.selectorTables
    },
    labelPatterns: {
      ...builtinRules.labelPatterns,
      ...remoteRules.labelPatterns
    },
    answerMaps: {
      ...builtinRules.answerMaps,
      ...remoteRules.answerMaps
    },
    fieldTypes: {
      ...builtinRules.fieldTypes,
      ...remoteRules.fieldTypes
    },
    params: {
      ...builtinRules.params,
      ...remoteRules.params
    }
  };
  return createResolvedRules(mergedRules, "remote", payload.ruleVersion);
}
