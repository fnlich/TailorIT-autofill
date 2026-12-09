import { resolveSiteRules } from "./resolve";
import { MAX_PARAM_VALUE } from "../../constants/core";
const isValidCssSelector = selector => {
  try {
    if (typeof document === "undefined" || typeof document.createDocumentFragment !== "function") return true;
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch (error) {
    return !(error instanceof Error && error.name === "SyntaxError");
  }
};
const isValidXPath = expression => {
  try {
    if (typeof document === "undefined" || typeof document.createExpression !== "function") return true;
    document.createExpression(expression);
    return true;
  } catch (error) {
    return !(error instanceof Error && error.name === "SyntaxError");
  }
};
const isWithinBounds = (value, bounds) => !bounds || (!bounds.integer || !!Number.isInteger(value)) && (typeof bounds.min !== "number" || !(value < bounds.min)) && (typeof bounds.max !== "number" || !(value > bounds.max));
const isNonEmptyString = value => typeof value === "string" && value.trim() !== "";
const countCaptureGroups = regex => (RegExp(regex.source + "|").exec("")?.length ?? 1) - 1;
const compileRegExpWithFallback = (pattern, fallbackPattern, flags, minGroups) => {
  try {
    const regex = new RegExp(pattern, flags);
    if (countCaptureGroups(regex) >= minGroups) return regex;
  } catch {}
  return new RegExp(fallbackPattern, flags);
};
const hasStatefulFlags = flags => /[gy]/.test(flags ?? "");
export const fillTemplate = (template, values) => Object.entries(values).reduce((result, [key, replacement]) => result.replaceAll(`{${key}}`, () => replacement), template);
const templateHasAllKeys = (template, values) => Object.keys(values).every(key => template.includes(`{${key}}`));
export function createSiteRuleAccessors(options) {
  const {
    siteKey,
    builtin,
    getSnapshotRules
  } = options;
  const builtinSelectorList = tableKey => {
    const selectors = builtin.selectorTables?.[tableKey];
    return Array.isArray(selectors) ? selectors.filter(isNonEmptyString) : [];
  };
  const builtinAnswerList = mapKey => {
    const answers = builtin.answerMaps?.[mapKey];
    return Array.isArray(answers) ? answers : [];
  };
  const builtinAnswerRecord = mapKey => {
    const record = builtin.answerMaps?.[mapKey];
    return record && !Array.isArray(record) && typeof record === "object" ? record : {};
  };
  const builtinLabelList = patternKey => {
    const patterns = builtin.labelPatterns?.[patternKey];
    return Array.isArray(patterns) ? patterns.filter(isNonEmptyString) : [];
  };
  const fallbackRules = resolveSiteRules(siteKey, null, "0");
  const activeRules = () => getSnapshotRules() ?? fallbackRules;
  const memoCache = new WeakMap();
  const memo = (cacheKey, compute) => {
    const rules = activeRules();
    let rulesCache = memoCache.get(rules);
    if (!rulesCache) {
      rulesCache = new Map();
      memoCache.set(rules, rulesCache);
    }
    if (rulesCache.has(cacheKey)) return rulesCache.get(cacheKey);
    const computed = compute();
    rulesCache.set(cacheKey, computed);
    return computed;
  };
  const selectorListFrom = (rules, tableKey) => {
    const selectors = rules.selectorList(tableKey);
    return selectors.length ? selectors : builtinSelectorList(tableKey);
  };
  const answerListFrom = (rules, mapKey) => {
    const answers = rules.answerMap(mapKey);
    return Array.isArray(answers) && answers.some(isNonEmptyString) ? answers : builtinAnswerList(mapKey);
  };
  const answerRecordFrom = (rules, mapKey) => {
    const record = rules.answerMap(mapKey);
    return record && !Array.isArray(record) && typeof record === "object" && Object.keys(record).length && Object.values(record).every(recordValue => typeof recordValue === "string") ? record : builtinAnswerRecord(mapKey);
  };
  const labelListFrom = (rules, patternKey) => {
    const patterns = rules.labelPatterns(patternKey).filter(isNonEmptyString);
    return patterns.length ? patterns : builtinLabelList(patternKey);
  };
  const builtinParam = (paramKey, fallback) => {
    const paramValue = builtin.params?.[paramKey];
    return typeof paramValue === "number" && Number.isFinite(paramValue) && paramValue > 0 ? paramValue : fallback;
  };
  const paramFrom = (rules, paramKey, fallback, bounds) => {
    const paramValue = rules.param(paramKey, fallback);
    return isWithinBounds(paramValue, bounds) ? Math.min(paramValue, MAX_PARAM_VALUE) : builtinParam(paramKey, fallback);
  };
  const selectorList = tableKey => memo(`sel:${tableKey}`, () => selectorListFrom(activeRules(), tableKey)).slice();
  const answerList = mapKey => memo(`ans:${mapKey}`, () => answerListFrom(activeRules(), mapKey)).slice();
  const labelList = patternKey => memo(`lab:${patternKey}`, () => labelListFrom(activeRules(), patternKey)).slice();
  const answerRecord = mapKey => ({
    ...memo(`rec:${mapKey}`, () => answerRecordFrom(activeRules(), mapKey))
  });
  const param = (paramKey, fallback, bounds?) => memo(`param:${paramKey}:${fallback}:${bounds ? JSON.stringify(bounds) : ""}`, () => paramFrom(activeRules(), paramKey, fallback, bounds));
  const computeCssList = tableKey => {
    const validSelectors = selectorList(tableKey).filter(isValidCssSelector);
    return validSelectors.length ? validSelectors : builtinSelectorList(tableKey).filter(isValidCssSelector);
  };
  const cssList = tableKey => memo(`css:${tableKey}`, () => computeCssList(tableKey));
  const computeXpathList = tableKey => {
    const validExpressions = selectorList(tableKey).filter(isValidXPath);
    return validExpressions.length ? validExpressions : builtinSelectorList(tableKey).filter(isValidXPath);
  };
  const xpathList = tableKey => memo(`xpath:${tableKey}`, () => computeXpathList(tableKey));
  const firstOrEmpty = list => list[0] ?? "";
  const buildRegExp = (kind, key, flags, minGroups) => {
    const patterns = kind === "label" ? labelList(key) : answerList(key);
    const builtinPatterns = kind === "label" ? builtinLabelList(key) : builtinAnswerList(key);
    return compileRegExpWithFallback(firstOrEmpty(patterns), firstOrEmpty(builtinPatterns), flags, minGroups);
  };
  const regExpFor = (kind, key, flags, minGroups = 0) => hasStatefulFlags(flags) ? buildRegExp(kind, key, flags, minGroups) : memo(`re:${kind}:${key}:${flags ?? ""}:${minGroups}`, () => buildRegExp(kind, key, flags, minGroups));
  const buildRegExpList = (kind, key, flags) => {
    const patterns = kind === "label" ? labelList(key) : answerList(key);
    try {
      return patterns.map(pattern => new RegExp(pattern, flags));
    } catch {
      const builtinPatterns = kind === "label" ? builtinLabelList(key) : builtinAnswerList(key);
      return builtinPatterns.map(builtinPattern => new RegExp(builtinPattern, flags));
    }
  };
  const regExpListFor = (kind, key, flags) => hasStatefulFlags(flags) ? buildRegExpList(kind, key, flags) : memo(`reList:${kind}:${key}:${flags ?? ""}`, () => buildRegExpList(kind, key, flags));
  const templateFor = (kind, key, values) => memo(`tpl:${kind}:${key}:${Object.keys(values).sort().join(",")}`, () => {
    const template = firstOrEmpty(kind === "selector" ? selectorList(key) : answerList(key));
    const builtinTemplate = firstOrEmpty(kind === "selector" ? builtinSelectorList(key) : builtinAnswerList(key));
    return templateHasAllKeys(template, values) ? template : builtinTemplate;
  });
  const renderTemplate = (kind, key, values) => fillTemplate(templateFor(kind, key, values), values);
  const cssTemplate = (tableKey, values) => {
    const selector = renderTemplate("selector", tableKey, values);
    return isValidCssSelector(selector) ? selector : fillTemplate(firstOrEmpty(builtinSelectorList(tableKey)), values);
  };
  const isUrlPath = value => value.startsWith("/") && !value.startsWith("//");
  const answerUrlPath = mapKey => {
    const urlPath = firstOrEmpty(answerList(mapKey));
    return isUrlPath(urlPath) ? urlPath : firstOrEmpty(builtinAnswerList(mapKey));
  };
  const answerUrlPathTemplate = (mapKey, values) => {
    const urlPath = renderTemplate("answer", mapKey, values);
    return isUrlPath(urlPath) ? urlPath : fillTemplate(firstOrEmpty(builtinAnswerList(mapKey)), values);
  };
  return {
    activeRules,
    memo,
    selectorList,
    css: tableKey => cssList(tableKey).join(", "),
    cssList,
    xpath: tableKey => firstOrEmpty(xpathList(tableKey)),
    xpathList: tableKey => xpathList(tableKey).slice(),
    answerList,
    answerRecord,
    labelList,
    param,
    labelRegExp: (patternKey, flags?, minGroups?) => regExpFor("label", patternKey, flags, minGroups),
    answerRegExp: (mapKey, flags?, minGroups?) => regExpFor("answer", mapKey, flags, minGroups),
    labelRegExpList: (patternKey, flags?) => regExpListFor("label", patternKey, flags),
    answerRegExpList: (mapKey, flags?) => regExpListFor("answer", mapKey, flags),
    selectorTemplate: (tableKey, values) => renderTemplate("selector", tableKey, values),
    answerTemplate: (mapKey, values) => renderTemplate("answer", mapKey, values),
    cssTemplate,
    answerUrlPath,
    answerUrlPathTemplate,
    selectorListFrom,
    answerListFrom,
    answerRecordFrom,
    labelListFrom,
    paramFrom
  };
}
