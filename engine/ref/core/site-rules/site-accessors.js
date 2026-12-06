var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillTemplate", () => fillTemplate),
  parcelHelpers.export(exports, "createSiteRuleAccessors", () => createSiteRuleAccessors);
var _resolve = require("./resolve");
let MAX_PARAM_VALUE = 6e5,
  isValidCssSelector = selector => {
    try {
      if ("undefined" == typeof document || "function" != typeof document.createDocumentFragment)
        return true;
      return document.createDocumentFragment().querySelector(selector),
        true
    } catch (error) {
      return !(error instanceof Error && "SyntaxError" === error.name)
    }
  },
  isValidXPath = expression => {
    try {
      if ("undefined" == typeof document || "function" != typeof document.createExpression) return true;
      return document.createExpression(expression), true
    } catch (error) {
      return !(error instanceof Error && "SyntaxError" === error.name)
    }
  },
  isWithinBounds = (value, bounds) => !bounds
    || (!bounds.integer || !!Number.isInteger(value))
      && ("number" != typeof bounds.min || !(value < bounds.min))
      && ("number" != typeof bounds.max || !(value > bounds.max)),
  isNonEmptyString = value => "string" == typeof value && "" !== value.trim(),
  countCaptureGroups = regex => (RegExp(regex.source + "|").exec("")?.length ?? 1) - 1,
  compileRegExpWithFallback = (pattern, fallbackPattern, flags, minGroups) => {
    try {
      let regex = new RegExp(pattern, flags);
      if (countCaptureGroups(regex) >= minGroups) return regex
    } catch {}
    return new RegExp(fallbackPattern, flags)
  },
  hasStatefulFlags = flags => /[gy]/.test(flags ?? ""),
  fillTemplate = (template, values) => Object.entries(values)
    .reduce(
      (result, [key, replacement]) => result.replaceAll(`{${key}}`, () => replacement),
      template
    ),
  templateHasAllKeys = (template, values) => Object.keys(values).every(key => template.includes(`{${key}}`));
function createSiteRuleAccessors(options) {
  let{ siteKey: siteKey, builtin: builtin, getSnapshotRules: getSnapshotRules } = options,
    builtinSelectorList = tableKey => {
      let selectors = builtin.selectorTables?.[tableKey];
      return Array.isArray(selectors) ? selectors.filter(isNonEmptyString) : []
    },
    builtinAnswerList = mapKey => {
      let answers = builtin.answerMaps?.[mapKey];
      return Array.isArray(answers) ? answers : []
    },
    builtinAnswerRecord = mapKey => {
      let record = builtin.answerMaps?.[mapKey];
      return record && !Array.isArray(record) && "object" == typeof record ? record : {}
    },
    builtinLabelList = patternKey => {
      let patterns = builtin.labelPatterns?.[patternKey];
      return Array.isArray(patterns) ? patterns.filter(isNonEmptyString) : []
    },
    fallbackRules = (0, _resolve.resolveSiteRules)(siteKey, null, "0"),
    activeRules = () => getSnapshotRules() ?? fallbackRules,
    memoCache = new WeakMap,
    memo = (cacheKey, compute) => {
      let rules = activeRules(), rulesCache = memoCache.get(rules);
      if (rulesCache || (rulesCache = new Map, memoCache.set(rules, rulesCache)),
        rulesCache.has(cacheKey)) return rulesCache.get(cacheKey);
      let computed = compute();
      return rulesCache.set(cacheKey, computed), computed
    },
    selectorListFrom = (rules, tableKey) => {
      let selectors = rules.selectorList(tableKey);
      return selectors.length ? selectors : builtinSelectorList(tableKey)
    },
    answerListFrom = (rules, mapKey) => {
      let answers = rules.answerMap(mapKey);
      return Array.isArray(answers) && answers.some(isNonEmptyString) ? answers : builtinAnswerList(mapKey)
    },
    answerRecordFrom = (rules, mapKey) => {
      let record = rules.answerMap(mapKey);
      return record
        && !Array.isArray(record)
        && "object" == typeof record
        && Object.keys(record).length
        && Object.values(record).every(recordValue => "string" == typeof recordValue)
        ? record
        : builtinAnswerRecord(mapKey)
    },
    labelListFrom = (rules, patternKey) => {
      let patterns = rules.labelPatterns(patternKey).filter(isNonEmptyString);
      return patterns.length ? patterns : builtinLabelList(patternKey)
    },
    builtinParam = (paramKey, fallback) => {
      let paramValue = builtin.params?.[paramKey];
      return "number" == typeof paramValue && Number.isFinite(paramValue) && paramValue > 0 ? paramValue : fallback
    },
    paramFrom = (rules, paramKey, fallback, bounds) => {
      let paramValue = rules.param(paramKey, fallback);
      return isWithinBounds(paramValue, bounds) ? Math.min(paramValue, MAX_PARAM_VALUE) : builtinParam(paramKey, fallback)
    },
    selectorList = tableKey => memo(`sel:${tableKey}`, () => selectorListFrom(activeRules(), tableKey)).slice(),
    answerList = mapKey => memo(`ans:${mapKey}`, () => answerListFrom(activeRules(), mapKey)).slice(),
    labelList = patternKey => memo(`lab:${patternKey}`, () => labelListFrom(activeRules(), patternKey)).slice(),
    answerRecord = mapKey => ({ ...memo(`rec:${mapKey}`, () => answerRecordFrom(activeRules(), mapKey)) }),
    param = (paramKey, fallback, bounds) => memo(
      `param:${paramKey}:${fallback}:${bounds ? JSON.stringify(bounds) : ""}`,
      () => paramFrom(activeRules(), paramKey, fallback, bounds)
    ),
    computeCssList = tableKey => {
      let validSelectors = selectorList(tableKey).filter(isValidCssSelector);
      return validSelectors.length ? validSelectors : builtinSelectorList(tableKey).filter(isValidCssSelector)
    },
    cssList = tableKey => memo(`css:${tableKey}`, () => computeCssList(tableKey)),
    computeXpathList = tableKey => {
      let validExpressions = selectorList(tableKey).filter(isValidXPath);
      return validExpressions.length ? validExpressions : builtinSelectorList(tableKey).filter(isValidXPath)
    },
    xpathList = tableKey => memo(`xpath:${tableKey}`, () => computeXpathList(tableKey)),
    firstOrEmpty = list => list[0] ?? "",
    buildRegExp = (kind, key, flags, minGroups) => {
      let patterns = "label" === kind ? labelList(key) : answerList(key),
        builtinPatterns = "label" === kind ? builtinLabelList(key) : builtinAnswerList(key);
      return compileRegExpWithFallback(
        firstOrEmpty(patterns),
        firstOrEmpty(builtinPatterns),
        flags,
        minGroups
      )
    },
    regExpFor = (kind, key, flags, minGroups = 0) => hasStatefulFlags(flags)
      ? buildRegExp(kind, key, flags, minGroups)
      : memo(
        `re:${kind}:${key}:${flags ?? ""}:${minGroups}`,
        () => buildRegExp(kind, key, flags, minGroups)
      ),
    buildRegExpList = (kind, key, flags) => {
      let patterns = "label" === kind ? labelList(key) : answerList(key);
      try {
        return patterns.map(pattern => new RegExp(pattern, flags))
      } catch {
        let builtinPatterns = "label" === kind ? builtinLabelList(key) : builtinAnswerList(key);
        return builtinPatterns.map(builtinPattern => new RegExp(builtinPattern, flags))
      }
    },
    regExpListFor = (kind, key, flags) => hasStatefulFlags(flags)
      ? buildRegExpList(kind, key, flags)
      : memo(`reList:${kind}:${key}:${flags ?? ""}`, () => buildRegExpList(kind, key, flags)),
    templateFor = (kind, key, values) => memo(`tpl:${kind}:${key}:${Object.keys(values).sort().join(",")}`, () => {
      let template = firstOrEmpty("selector" === kind ? selectorList(key) : answerList(key)),
        builtinTemplate = firstOrEmpty("selector" === kind ? builtinSelectorList(key) : builtinAnswerList(key));
      return templateHasAllKeys(template, values) ? template : builtinTemplate
    }),
    renderTemplate = (kind, key, values) => fillTemplate(templateFor(kind, key, values), values),
    cssTemplate = (tableKey, values) => {
      let selector = renderTemplate("selector", tableKey, values);
      return isValidCssSelector(selector) ? selector : fillTemplate(firstOrEmpty(builtinSelectorList(tableKey)), values)
    },
    isUrlPath = value => value.startsWith("/") && !value.startsWith("//"),
    answerUrlPath = mapKey => {
      let urlPath = firstOrEmpty(answerList(mapKey));
      return isUrlPath(urlPath) ? urlPath : firstOrEmpty(builtinAnswerList(mapKey))
    },
    answerUrlPathTemplate = (mapKey, values) => {
      let urlPath = renderTemplate("answer", mapKey, values);
      return isUrlPath(urlPath) ? urlPath : fillTemplate(firstOrEmpty(builtinAnswerList(mapKey)), values)
    };
  return {
    activeRules: activeRules,
    memo: memo,
    selectorList: selectorList,
    css: tableKey => cssList(tableKey).join(", "),
    cssList: cssList,
    xpath: tableKey => firstOrEmpty(xpathList(tableKey)),
    xpathList: tableKey => xpathList(tableKey).slice(),
    answerList: answerList,
    answerRecord: answerRecord,
    labelList: labelList,
    param: param,
    labelRegExp: (patternKey, flags, minGroups) => regExpFor("label", patternKey, flags, minGroups),
    answerRegExp: (mapKey, flags, minGroups) => regExpFor("answer", mapKey, flags, minGroups),
    labelRegExpList: (patternKey, flags) => regExpListFor("label", patternKey, flags),
    answerRegExpList: (mapKey, flags) => regExpListFor("answer", mapKey, flags),
    selectorTemplate: (tableKey, values) => renderTemplate("selector", tableKey, values),
    answerTemplate: (mapKey, values) => renderTemplate("answer", mapKey, values),
    cssTemplate: cssTemplate,
    answerUrlPath: answerUrlPath,
    answerUrlPathTemplate: answerUrlPathTemplate,
    selectorListFrom: selectorListFrom,
    answerListFrom: answerListFrom,
    answerRecordFrom: answerRecordFrom,
    labelListFrom: labelListFrom,
    paramFrom: paramFrom
  }
}
