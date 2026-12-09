import { PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS, DEBUG_FLAG_KEY } from "../../constants/fill/pre-autofill-flow";
export { PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS };
function requirePageRuleCtaText({
  pageKind,
  rule
}) {
  if (!rule.ctaText) throw Error(`Missing pre-autofill CTA text for page kind: ${pageKind}`);
  return rule.ctaText;
}
export function definePreAutofillPageRules(pageRules) {
  return Object.fromEntries(Object.entries(pageRules).map(([pageKind, rule]) => [pageKind, {
    ...rule,
    pageKind,
    ctaText: requirePageRuleCtaText({
      pageKind,
      rule
    })
  }]));
}
export function parsePreAutofillUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}
export function hasPreAutofillElement(doc, selector) {
  return doc.querySelector(selector) !== null;
}
export function hasPreAutofillElementText({
  document: doc,
  selector,
  text
}) {
  const element = doc.querySelector(selector);
  const elementText = element?.textContent?.trim() ?? "";
  return typeof text === "string" ? elementText.toLowerCase() === text.toLowerCase() : text.test(elementText);
}
function toPageRuleList(pageRules) {
  return Array.isArray(pageRules) ? pageRules : Object.values(pageRules);
}
function toPatternList(patterns) {
  return patterns ? Array.isArray(patterns) ? patterns : [patterns] : [];
}
function matchesPageCondition(condition, context) {
  if (condition.title && !condition.title.test(context.document.title.trim())) return false;
  const urlPatterns = toPatternList(condition.url);
  return (!(urlPatterns.length > 0) || !!urlPatterns.some(urlPattern => urlPattern.test(context.parsedUrl.pathname))) && (!condition.element || !!hasPreAutofillElement(context.document, condition.element)) && (!condition.elementText || !!hasPreAutofillElementText({
    document: context.document,
    selector: condition.elementText.selector,
    text: condition.elementText.text
  }));
}
function matchesPageRule(rule, context) {
  const excludeUrlPatterns = typeof rule.excludeUrl === "function" ? rule.excludeUrl() : rule.excludeUrl;
  if (excludeUrlPatterns?.some(excludePattern => excludePattern.test(context.parsedUrl.pathname))) return false;
  if (rule.detect) return rule.detect(context);
  const allConditions = rule.all ?? [];
  if (allConditions.length > 0 && !allConditions.every(condition => matchesPageCondition(condition, context))) return false;
  const anyConditions = rule.any ?? [];
  return anyConditions.length === 0 ? allConditions.length > 0 : anyConditions.some(condition => matchesPageCondition(condition, context));
}
export function resolvePreAutofillPageRule({
  flowId,
  pageRules,
  context
}) {
  const parsedUrl = parsePreAutofillUrl(context.url);
  if (!parsedUrl) return null;
  const ruleContext = {
    ...context,
    parsedUrl
  };
  const matchedRule = toPageRuleList(pageRules).find(rule => matchesPageRule(rule, ruleContext));
  return matchedRule ? {
    flowId,
    pageKind: matchedRule.pageKind,
    ctaText: matchedRule.ctaText
  } : null;
}
export function createPreAutofillAdapter({
  flowId,
  pageRules,
  start,
  shouldResume
}) {
  return {
    flowId,
    detect: context => resolvePreAutofillPageRule({
      flowId,
      pageRules,
      context
    }),
    start,
    shouldResume
  };
}
export function getPreAutofillFlowDebugDelayMs() {
  if (typeof window === "undefined") return 0;
  try {
    const isDebugEnabled = new URLSearchParams(window.location?.search ?? "").get(DEBUG_FLAG_KEY) === "1" || window.localStorage?.getItem(DEBUG_FLAG_KEY) === "1";
    return isDebugEnabled ? PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS : 0;
  } catch {
    return 0;
  }
}
export function waitForPreAutofillFlowDebugStep(stepLabel, signal) {
  const delayMs = getPreAutofillFlowDebugDelayMs();
  return delayMs <= 0 || signal?.aborted ? Promise.resolve() : (console.debug(`[pre-autofill-flow] ${stepLabel}; sleeping ${delayMs}ms for UI inspection`), new Promise(resolve => {
    const timeoutId = setTimeout(resolve, delayMs);
    signal?.addEventListener("abort", () => {
      clearTimeout(timeoutId);
      resolve();
    }, {
      once: true
    });
  }));
}
export function resolvePreAutofillFlow({
  targetName,
  registry,
  ...context
}) {
  const adapters = registry[targetName] ?? [];
  for (const adapter of adapters) {
    const match = adapter.detect({
      ...context,
      targetName
    });
    if (match) return match;
  }
  return null;
}
export async function startPreAutofillFlow({
  targetName,
  registry,
  match,
  ...context
}) {
  const adapters = registry[targetName] ?? [];
  const matchedAdapter = adapters.find(adapter => adapter.flowId === match.flowId);
  return !!matchedAdapter?.start && (await matchedAdapter.start({
    ...context,
    targetName,
    match
  }), true);
}
export function shouldResumePreAutofillFlow({
  targetName,
  registry,
  match,
  ...context
}) {
  const adapters = registry[targetName] ?? [];
  const matchedAdapter = adapters.find(adapter => adapter.flowId === match.flowId);
  return matchedAdapter?.shouldResume?.({
    ...context,
    targetName,
    match
  }) ?? false;
}
