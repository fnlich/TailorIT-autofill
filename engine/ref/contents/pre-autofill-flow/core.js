var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS",
    () => PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS
  ),
  parcelHelpers.export(exports, "definePreAutofillPageRules", () => definePreAutofillPageRules),
  parcelHelpers.export(exports, "parsePreAutofillUrl", () => parsePreAutofillUrl),
  parcelHelpers.export(exports, "hasPreAutofillElement", () => hasPreAutofillElement),
  parcelHelpers.export(exports, "hasPreAutofillElementText", () => hasPreAutofillElementText),
  parcelHelpers.export(exports, "resolvePreAutofillPageRule", () => resolvePreAutofillPageRule),
  parcelHelpers.export(exports, "createPreAutofillAdapter", () => createPreAutofillAdapter),
  parcelHelpers.export(
    exports,
    "getPreAutofillFlowDebugDelayMs",
    () => getPreAutofillFlowDebugDelayMs
  ),
  parcelHelpers.export(
    exports,
    "waitForPreAutofillFlowDebugStep",
    () => waitForPreAutofillFlowDebugStep
  ),
  parcelHelpers.export(exports, "resolvePreAutofillFlow", () => resolvePreAutofillFlow),
  parcelHelpers.export(exports, "startPreAutofillFlow", () => startPreAutofillFlow),
  parcelHelpers.export(
    exports,
    "shouldResumePreAutofillFlow",
    () => shouldResumePreAutofillFlow
  );
let PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS = 1e3;
function requirePageRuleCtaText({ pageKind: pageKind, rule: rule }) {
  if (!rule.ctaText) throw Error(`Missing pre-autofill CTA text for page kind: ${pageKind}`);
  return rule.ctaText
}
function definePreAutofillPageRules(pageRules) {
  return Object.fromEntries(Object.entries(pageRules)
    .map(([pageKind, rule]) => [pageKind, {
      ...rule,
      pageKind: pageKind,
      ctaText: requirePageRuleCtaText({ pageKind: pageKind, rule: rule })
    }]))
}
function parsePreAutofillUrl(url) {
  try {
    return new URL(url)
  } catch {
    return null
  }
}
function hasPreAutofillElement(doc, selector) {
  return null !== doc.querySelector(selector)
}
function hasPreAutofillElementText({ document: doc, selector: selector, text: text }) {
  let element = doc.querySelector(selector),
    elementText = element?.textContent?.trim() ?? "";
  return "string" == typeof text ? elementText.toLowerCase() === text.toLowerCase() : text.test(elementText)
}
function toPageRuleList(pageRules) {
  return Array.isArray(pageRules) ? pageRules : Object.values(pageRules)
}
function toPatternList(patterns) {
  return patterns ? Array.isArray(patterns) ? patterns : [patterns] : []
}
function matchesPageCondition(condition, context) {
  if (condition.title && !condition.title.test(context.document.title.trim())) return false;
  let urlPatterns = toPatternList(condition.url);
  return (!(urlPatterns.length > 0) || !!urlPatterns.some(urlPattern => urlPattern.test(context.parsedUrl.pathname)))
    && (!condition.element || !!hasPreAutofillElement(context.document, condition.element))
    && (!condition.elementText
      || !!hasPreAutofillElementText({
        document: context.document,
        selector: condition.elementText.selector,
        text: condition.elementText.text
      }))
}
function matchesPageRule(rule, context) {
  let excludeUrlPatterns = "function" == typeof rule.excludeUrl ? rule.excludeUrl() : rule.excludeUrl;
  if (excludeUrlPatterns?.some(excludePattern => excludePattern.test(context.parsedUrl.pathname))) return false;
  if (rule.detect) return rule.detect(context);
  let allConditions = rule.all ?? [];
  if (allConditions.length > 0 && !allConditions.every(condition => matchesPageCondition(condition, context))) return false;
  let anyConditions = rule.any ?? [];
  return 0 === anyConditions.length
    ? allConditions.length > 0
    : anyConditions.some(condition => matchesPageCondition(condition, context))
}
function resolvePreAutofillPageRule({ flowId: flowId, pageRules: pageRules, context: context }) {
  let parsedUrl = parsePreAutofillUrl(context.url);
  if (!parsedUrl) return null;
  let ruleContext = { ...context, parsedUrl: parsedUrl },
    matchedRule = toPageRuleList(pageRules).find(rule => matchesPageRule(rule, ruleContext));
  return matchedRule ? {
    flowId: flowId,
    pageKind: matchedRule.pageKind,
    ctaText: matchedRule.ctaText
  } : null
}
function createPreAutofillAdapter({ flowId: flowId, pageRules: pageRules, start: start, shouldResume: shouldResume }) {
  return {
    flowId: flowId,
    detect: context => resolvePreAutofillPageRule({ flowId: flowId, pageRules: pageRules, context: context }),
    start: start,
    shouldResume: shouldResume
  }
}
function getPreAutofillFlowDebugDelayMs() {
  if ("undefined" == typeof window) return 0;
  try {
    let debugFlagKey = "tailorit_pre_autofill_debug",
      isDebugEnabled = "1" === new URLSearchParams(window.location?.search ?? "").get(debugFlagKey)
        || window.localStorage?.getItem(debugFlagKey) === "1";
    return isDebugEnabled ? PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS : 0
  } catch {
    return 0
  }
}
function waitForPreAutofillFlowDebugStep(stepLabel, signal) {
  let delayMs = getPreAutofillFlowDebugDelayMs();
  return delayMs <= 0 || signal?.aborted
    ? Promise.resolve()
    : (console.debug(`[pre-autofill-flow] ${stepLabel}; sleeping ${delayMs}ms for UI inspection`),
      new Promise(resolve => {
        let timeoutId = setTimeout(resolve, delayMs);
        signal?.addEventListener("abort", () => {
          clearTimeout(timeoutId), resolve()
        }, { once: true })
      }))
}
function resolvePreAutofillFlow({ targetName: targetName, registry: registry, ...context }) {
  let adapters = registry[targetName] ?? [];
  for (let adapter of adapters) {
    let match = adapter.detect({ ...context, targetName: targetName });
    if (match) return match
  }
  return null
}
async function startPreAutofillFlow({ targetName: targetName, registry: registry, match: match, ...context }) {
  let adapters = registry[targetName] ?? [],
    matchedAdapter = adapters.find(adapter => adapter.flowId === match.flowId);
  return !!matchedAdapter?.start && (await matchedAdapter.start({ ...context, targetName: targetName, match: match }),
    true)
}
function shouldResumePreAutofillFlow({ targetName: targetName, registry: registry, match: match, ...context }) {
  let adapters = registry[targetName] ?? [],
    matchedAdapter = adapters.find(adapter => adapter.flowId === match.flowId);
  return matchedAdapter?.shouldResume?.({ ...context, targetName: targetName, match: match }) ?? false
}
