var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "KILLSWITCH_BLOCKED", () => KILLSWITCH_BLOCKED),
  parcelHelpers.export(exports, "resolveSiteRules", () => resolveSiteRules);
var _builtin = require("./builtin");
let KILLSWITCH_BLOCKED = "KILLSWITCH_BLOCKED",
  EMPTY_SITE_RULES = {
    selectorTables: {},
    labelPatterns: {},
    answerMaps: {},
    fieldTypes: {},
    params: {}
  },
  compareVersions = (versionA, versionB) => {
    let partsA = versionA.split(".").map(segmentA => parseInt(segmentA, 10) || 0),
      partsB = versionB.split(".").map(segmentB => parseInt(segmentB, 10) || 0);
    for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
      let diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
      if (0 !== diff) return diff
    }
    return 0
  },
  createResolvedRules = (rules, source, ruleVersion) => ({
    source: source,
    ruleVersion: ruleVersion,
    selector: tableKey => (rules.selectorTables[tableKey] ?? []).filter(selector => "" !== selector.trim()).join(", "),
    selectorList: tableKey => (rules.selectorTables[tableKey] ?? []).filter(selector => "" !== selector.trim()),
    labelPatterns: patternKey => rules.labelPatterns[patternKey] ?? [],
    answerMap: mapKey => rules.answerMaps[mapKey] ?? null,
    param: (paramKey, fallback) => {
      let paramValue = rules.params[paramKey];
      return "number" == typeof paramValue && Number.isFinite(paramValue) && paramValue > 0 ? paramValue : fallback
    }
  });
function resolveSiteRules(siteKey, payload, extensionVersion) {
  let builtinRules = _builtin.BUILTIN_SITE_RULES[siteKey] ?? EMPTY_SITE_RULES,
    remoteRules = payload?.sites?.[siteKey];
  if (!remoteRules) return createResolvedRules(builtinRules, "builtin", "builtin");
  if (remoteRules.minExtensionVersion && 0 > compareVersions(extensionVersion, remoteRules.minExtensionVersion))
    return createResolvedRules(builtinRules, "builtin_fallback", "builtin");
  let mergedRules = {
    selectorTables: { ...builtinRules.selectorTables, ...remoteRules.selectorTables },
    labelPatterns: { ...builtinRules.labelPatterns, ...remoteRules.labelPatterns },
    answerMaps: { ...builtinRules.answerMaps, ...remoteRules.answerMaps },
    fieldTypes: { ...builtinRules.fieldTypes, ...remoteRules.fieldTypes },
    params: { ...builtinRules.params, ...remoteRules.params }
  };
  return createResolvedRules(mergedRules, "remote", payload.ruleVersion)
}
