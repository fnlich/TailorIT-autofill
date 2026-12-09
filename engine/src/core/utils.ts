import { isIcimsNativeApplicationPage } from "./icims-native-page";
import { getIcimsAuthPageMode } from "./icims-auth";
import { createAutofillInvocation } from "./autofill-invocation";
import { isCareerplugValidationPage } from "./careerplug-validation";
import { readAvaturePortal } from "./avature-portal";
import { isWayfairAvatureApplicationUrl } from "./avature-route";
import { PAYCOR_HOST, isPaycorJobUrl } from "./paycor-route";
import { readIcimsBrandedJob } from "./icims-branded";
import { IFRAME_EVENTS } from "../constants/enums";
import { PAGE_SOURCE_ATS_LIST, CONSTRAINED_SITE_RULES, SUPPORT_DOMAINS, SUPPORT_PATTERNS, QUERY_PARAM_LIST, IFRAME_ONLY_DOMAINS, IFRAME_CHECK_PATTERN, SUPPORT_HOSTS } from "./supported-sites";
import { DEFAULT_INITIAL_DELAY_MS, DEFAULT_POLL_INTERVAL_MS, DEFAULT_TIMEOUT_MS } from "../constants/core";
let iframeLoadedByWindow = new WeakMap();
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
export function clearIframeLoadedStateForTest() {
  iframeLoadedByWindow = new WeakMap();
}
export function markIframeLoadedFromMessage(sourceWindow, url) {
  if (typeof window !== "undefined") window.iframeLoaded = true;
  if (sourceWindow && typeof sourceWindow === "object") iframeLoadedByWindow.set(sourceWindow, {
    url,
    loadedAt: Date.now()
  });
}
function isAutofillableIframeUrl(url) {
  return !url || checkSupportIframeSrc(url) && !shouldSkipAutofillIframeSrc(url);
}
function hasIframeLoadedSince(iframe, sinceTimestamp) {
  const contentWindow = iframe.contentWindow;
  if (!contentWindow) return false;
  const loadedState = iframeLoadedByWindow.get(contentWindow);
  return !!loadedState && !(loadedState.loadedAt < sinceTimestamp) && isAutofillableIframeUrl(loadedState.url);
}
function isElementVisible(element) {
  if (element.isConnected === false) return false;
  for (let currentElement = element; currentElement; currentElement = currentElement.parentElement) {
    if (currentElement.hidden || currentElement.getAttribute?.("aria-hidden") === "true" || currentElement.getAttribute?.("inert") != null) return false;
    const view = currentElement.ownerDocument?.defaultView;
    if (view) {
      const computedStyle = view.getComputedStyle(currentElement);
      if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse") return false;
    }
  }
  return true;
}
function getSupportedIframes() {
  const iframes = document.getElementsByTagName("iframe");
  return Array.from(iframes).filter(iframe => isElementVisible(iframe) && iframe.src && checkSupportIframeSrc(iframe.src) && !shouldSkipAutofillIframeSrc(iframe.src));
}
export function observeSupportedAutofillIframe(onSupportedIframe) {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  const checkSupportedIframes = () => {
    if (getSupportedIframes().length > 0 || isCareerplugValidationPage(window.location?.href || "")) onSupportedIframe();
  };
  const handleMessage = event => {
    if (event.data?.type !== IFRAME_EVENTS.IFRAME_LOADED) return;
    const matchingIframe = getSupportedIframes().find(iframe => iframe.contentWindow === event.source);
    if (matchingIframe) onSupportedIframe();
  };
  const mutationObserver = typeof MutationObserver !== "undefined" && document.documentElement ? new MutationObserver(checkSupportedIframes) : null;
  mutationObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["src", "hidden", "aria-hidden", "inert", "style", "class"],
    childList: true,
    subtree: true
  });
  window.addEventListener("message", handleMessage);
  checkSupportedIframes();
  return () => {
    mutationObserver?.disconnect();
    window.removeEventListener("message", handleMessage);
  };
}
export function shouldActivateDynamicIframeSupport(activationState) {
  return activationState.isSupportedNow && !activationState.hasActivated;
}
function waitForIframeLoaded(iframe, onLoaded, options) {
  const startedAt = Date.now();
  const initialSrc = iframe.src;
  const initialContentWindow = iframe.contentWindow;
  return new Promise(resolve => {
    let isSettled = false;
    let intervalId = null;
    let timeoutId = null;
    const clearTimers = () => {
      if (intervalId) clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };
    const settle = result => {
      if (!isSettled) {
        isSettled = true;
        clearTimers();
        resolve(result);
      }
    };
    const poll = () => {
      if (!isSettled) {
        if (!options.shouldContinue() || iframe.src !== initialSrc || iframe.contentWindow !== initialContentWindow || !isElementVisible(iframe)) {
          settle(false);
          return;
        }
        if (hasIframeLoadedSince(iframe, startedAt)) {
          onLoaded(iframe);
          settle(true);
          return;
        }
        iframe.contentWindow?.postMessage({
          type: IFRAME_EVENTS.REQUEST_IFRAME_LOADED,
          url: iframe.src
        }, "*");
      }
    };
    poll();
    if (!isSettled) {
      intervalId = setInterval(poll, options.pollIntervalMs);
      timeoutId = setTimeout(() => settle(false), options.timeoutMs);
    }
  });
}
async function postToSupportedIframes(sendMessage, options: Record<string, any> = {}) {
  if (options.shouldContinue?.() === false) return false;
  const iframes = getSupportedIframes();
  if (!iframes.length) return false;
  const waitOptions = {
    pollIntervalMs: options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    shouldContinue: options.shouldContinue ?? (() => true)
  };
  const results = await Promise.all(iframes.map(iframe => waitForIframeLoaded(iframe, sendMessage, waitOptions)));
  return results.some(Boolean);
}
export const startIframeAutoFill = async (fromAgent = false, options: Record<string, any> = {}) => {
  const invocation = options.invocation ?? createAutofillInvocation(fromAgent ? "agent" : "manual");
  await sleep(options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS);
  return postToSupportedIframes(iframe => {
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
      data: {
        timestamp: Date.now(),
        invocation,
        fromAgent
      },
      url: iframe.src
    }, "*");
  }, options);
};
export function shouldStartIframeAutofill(siteDomain) {
  if (!siteDomain) return true;
  try {
    const currentUrl = new URL(window.location.href);
    const normalizedPath = currentUrl.pathname.replace(/\/+$/, "");
    const isNativeApplyPage = isDomainMatch(currentUrl.hostname, siteDomain) && (normalizedPath === "/careers/apply" || /^\/careers\/apply\/[^/]+$/.test(normalizedPath) || /^\/careers\/job\/[^/]+\/apply$/.test(normalizedPath) || normalizedPath === "/careerhub/explore/jobs/apply" && !!currentUrl.searchParams.get("pid"));
    return !isNativeApplyPage;
  } catch {
    return true;
  }
}
export const checkIframeCoverLetter = () => {
  setTimeout(() => {
    postToSupportedIframes(iframe => {
      iframe.contentWindow?.postMessage({
        type: IFRAME_EVENTS.CHECK_IFRAME_COVER_LETTER,
        data: {
          timestamp: Date.now()
        },
        url: iframe.src
      }, "*");
    });
  }, 2000);
};
export const updateIframeUserInfo = userInfo => {
  postToSupportedIframes(iframe => {
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.UPDATE_IFRAME_DATA,
      data: userInfo,
      url: iframe.src
    }, "*");
  });
};
export const focusIframeLabel = labelData => {
  postToSupportedIframes(iframe => {
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.FOCUS_IFRAME_LABEL,
      data: labelData,
      url: iframe.src
    }, "*");
  });
};
export function focusIframeSectionResult(sectionResult) {
  if (typeof document !== "undefined") for (const iframe of getSupportedIframes()) {
    const targetOrigin = new URL(iframe.src).origin;
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.FOCUS_IFRAME_SECTION_RESULT,
      data: sectionResult,
      url: iframe.src
    }, targetOrigin);
  }
}
export const submitAgentApplication = () => {
  postToSupportedIframes(iframe => {
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.SUBMIT_APPLICATION,
      url: iframe.src
    }, "*");
  });
};
export const cancelIframeAutofill = () => {
  postToSupportedIframes(iframe => {
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.CANCEL_AUTO_FILL,
      url: iframe.src
    }, "*");
  });
};
export const skipIframeAutofill = () => {
  postToSupportedIframes(iframe => {
    iframe.contentWindow?.postMessage({
      type: IFRAME_EVENTS.SKIP_AUTO_FILL,
      url: iframe.src
    }, "*");
  });
};
export function isDomainMatch(hostname, domain) {
  return hostname === domain || hostname.endsWith("." + domain);
}
export function matchesAnyDomain(hostname, domains) {
  return domains.some(domain => isDomainMatch(hostname, domain));
}
export function checkPageSourceContains(keyword) {
  if (typeof document === "undefined") return false;
  const selector = `script[src*="${keyword}"], link[href*="${keyword}"]`;
  return document.querySelector(selector) !== null;
}
export function isDomainOrEmbedded(hostname, domain, pageSourceKeyword?) {
  return isDomainMatch(hostname, domain) || checkPageSourceContains(pageSourceKeyword ?? domain);
}
function hasEmbeddedAtsSource(hostname) {
  return PAGE_SOURCE_ATS_LIST.some(([keyword, atsDomain]) => !isDomainMatch(hostname, atsDomain) && checkPageSourceContains(keyword));
}
function matchesSiteRule(url, hostname, rule) {
  const matchesDomain = rule.domains.some(domain => isDomainMatch(hostname, domain));
  const matchesPattern = rule.patterns.some(pattern => pattern.includes(url.href));
  const matchesPageSource = !!(rule.pageSourceKeyword && rule.pageSourceDomain && !isDomainMatch(hostname, rule.pageSourceDomain) && checkPageSourceContains(rule.pageSourceKeyword));
  return matchesDomain || matchesPattern || matchesPageSource;
}
function matchesRuleRoute(url, rule) {
  if (rule.domains.includes(PAYCOR_HOST)) return isPaycorJobUrl(url);
  if (rule.domains.includes("careerplug.com") && /^\/jobs\/\d+\/apps\/?$/.test(url.pathname)) return isCareerplugValidationPage(url.href);
  const pathWithQueryAndHash = `${url.pathname}${url.search}${url.hash}`;
  return (rule.pathRegex?.test(url.pathname) ?? false) || (rule.urlRegex?.test(pathWithQueryAndHash) ?? false);
}
function matchesConstrainedSite(url, hostname) {
  return CONSTRAINED_SITE_RULES.some(rule => !!matchesSiteRule(url, hostname, rule) && matchesRuleRoute(url, rule));
}
function isConstrainedRouteMismatch(url, hostname) {
  return !getIcimsAuthPageMode(url.href) && CONSTRAINED_SITE_RULES.some(rule => matchesSiteRule(url, hostname, rule) && !matchesRuleRoute(url, rule));
}
function isSupportedUrl(url, hostname) {
  return !!(getIcimsAuthPageMode(url.href) || isWayfairAvatureApplicationUrl(url)) || !CONSTRAINED_SITE_RULES.some(rule => rule.pageSourceKeyword && matchesSiteRule(url, hostname, rule) && !matchesRuleRoute(url, rule)) && (SUPPORT_DOMAINS.some(domain => isDomainMatch(hostname, domain)) || SUPPORT_PATTERNS.some(pattern => pattern.includes(url.href)) || matchesConstrainedSite(url, hostname) || hasEmbeddedAtsSource(hostname) || typeof document !== "undefined" && (!!readIcimsBrandedJob(document, url.href) || readAvaturePortal(document, url.href)));
}
function isSupportedPage(url, hostname) {
  return !isConstrainedRouteMismatch(url, hostname) && (isSupportedUrl(url, hostname) || QUERY_PARAM_LIST.some(queryParam => url.searchParams.has(queryParam)));
}
function createExcludedPathRegex(pathSegment) {
  return RegExp(`/${pathSegment}(?=/|$)`, "i");
}
const EXCLUDED_PATH_PATTERNS = ["confirmation", "applyConfirmation", "careers/chatbot", "success(?:ful)?", "thank[_-]?you", "thanks", "SuccessfulRegistration"].map(createExcludedPathRegex);
export function isExcludedPage(url) {
  return EXCLUDED_PATH_PATTERNS.some(pattern => pattern.test(url.pathname));
}
export function checkSupportDomain() {
  const currentUrl = new URL(window.location.href);
  if (isIcimsNativeApplicationPage(currentUrl.href, document) || getIcimsAuthPageMode(currentUrl.href)) return true;
  if (isExcludedPage(currentUrl)) return false;
  const hostname = currentUrl.hostname;
  return !IFRAME_ONLY_DOMAINS.some(domain => isDomainMatch(hostname, domain)) && isSupportedUrl(currentUrl, hostname);
}
export function checkSupportStatus(url?) {
  try {
    const targetUrl = url || new URL(window.location.href);
    if (isExcludedPage(targetUrl)) return false;
    const hostname = targetUrl.hostname;
    if (isConstrainedRouteMismatch(targetUrl, hostname)) return false;
    if (isSupportedPage(targetUrl, hostname)) return true;
    if (IFRAME_CHECK_PATTERN.some(domain => isDomainMatch(hostname, domain))) return false;
    const iframes = document.getElementsByTagName("iframe");
    for (const iframe of iframes) if (iframe.src && checkSupportIframeSrc(iframe.src)) return true;
    return false;
  } catch (error) {
    console.error("checkSupportStatus error:", error);
    return false;
  }
}
export function checkSupportDomainLevel(url) {
  try {
    const targetUrl = url || new URL(window.location.href);
    return matchesAnyDomain(targetUrl.hostname, SUPPORT_HOSTS) || typeof document !== "undefined" && (!!readIcimsBrandedJob(document, targetUrl.href) || readAvaturePortal(document, targetUrl.href));
  } catch (error) {
    console.error("checkSupportDomainLevel error:", error);
    return false;
  }
}
export function checkSupportIframeSrc(src) {
  if (!src) return false;
  try {
    const srcUrl = new URL(src);
    if (isExcludedPage(srcUrl)) return false;
  } catch {}
  return IFRAME_CHECK_PATTERN.some(iframeDomain => iframeDomain === PAYCOR_HOST ? isPaycorJobUrl(src) : src.includes(iframeDomain));
}
export function shouldSkipAutofillIframeSrc(src) {
  if (!src) return false;
  try {
    const srcUrl = new URL(src, "https://invalid.local");
    const calledFrom = (srcUrl.searchParams.get("calledFrom") || "").toLowerCase();
    return isDomainMatch(srcUrl.hostname, "brassring.com") && /^\/TGNewUI\/Profile\/Home\/ProfileBuilder$/i.test(srcUrl.pathname) && (calledFrom === "resume" || calledFrom === "coverletter");
  } catch {
    return false;
  }
}
export function getExtensionVersion() {
  return typeof chrome === "undefined" ? "" : chrome?.runtime?.getManifest?.()?.version ?? "";
}
export function collectFormDataWithRepeatingGroups() {
  const formData = {};
  let processedElementCount = 0;
  let repeatingGroupFieldCount = 0;
  let maxRepeatingGroupIndex = -1;
  let terminalNumericKeyCount = 0;
  let maxTerminalNumericKeyIndex = -1;
  function parseRepeatingGroupName(name) {
    const match = name.match(/(.*)\[(\d+)\](.+)/);
    if (!match) return null;
    const fieldName = match[3].replace(/^\[|\]$/g, "");
    return fieldName ? {
      groupName: match[1],
      index: Number.parseInt(match[2], 10),
      fieldName
    } : null;
  }
  function parseTerminalNumericIndex(name) {
    const match = name.match(/\[(\d+)\]$/);
    return match ? Number.parseInt(match[1], 10) : null;
  }
  function getFieldLabel(field) {
    let labelElement = field.labels ? field.labels[0] : null;
    if (labelElement || field.id && (labelElement = document.querySelector(`label[for="${field.id}"]`))) return labelElement.textContent.trim();
    const parentElement = field.parentElement;
    return parentElement.tagName === "LABEL" ? parentElement.textContent.trim() : field.name || "";
  }
  const formElements = Array.from(document.querySelectorAll<any>("input, select, textarea"));
  const checkboxGroupsByForm = new Map();
  for (const element of formElements) {
    if (element.type !== "checkbox" || !element.name || !element.form) continue;
    let formCheckboxGroups = checkboxGroupsByForm.get(element.form);
    if (!formCheckboxGroups) {
      formCheckboxGroups = new Map();
      checkboxGroupsByForm.set(element.form, formCheckboxGroups);
    }
    const checkboxGroup = formCheckboxGroups.get(element.name) || [];
    checkboxGroup.push(element);
    formCheckboxGroups.set(element.name, checkboxGroup);
  }
  const processedCheckboxGroups = new Set();
  function processElement(element) {
    const name = element.name;
    const checkboxGroup = element.form ? checkboxGroupsByForm.get(element.form)?.get(name) : undefined;
    const isCheckboxGroup = element.type === "checkbox" && checkboxGroup?.length > 1;
    if (isCheckboxGroup) {
      if (processedCheckboxGroups.has(checkboxGroup)) return;
      processedCheckboxGroups.add(checkboxGroup);
    }
    const value = isCheckboxGroup ? checkboxGroup.filter(checkbox => checkbox.checked).map(checkbox => checkbox.value) : element.type === "checkbox" ? element.checked : element.tagName?.toLowerCase() === "select" && element.multiple ? Array.from(element.selectedOptions).map(option => option.value) : element.value;
    const label = getFieldLabel(element);
    processedElementCount += 1;
    const groupInfo = parseRepeatingGroupName(name);
    if (groupInfo) {
      const {
        groupName,
        index,
        fieldName
      } = groupInfo;
      repeatingGroupFieldCount += 1;
      maxRepeatingGroupIndex = Math.max(maxRepeatingGroupIndex, index);
      if (!formData[groupName]) formData[groupName] = [];
      if (!formData[groupName][index]) formData[groupName][index] = {};
      formData[groupName][index][fieldName] = {
        value,
        label
      };
    } else {
      const terminalIndex = parseTerminalNumericIndex(name);
      if (terminalIndex !== null) {
        terminalNumericKeyCount += 1;
        maxTerminalNumericKeyIndex = Math.max(maxTerminalNumericKeyIndex, terminalIndex);
      }
      formData[name] = {
        value,
        label
      };
    }
  }
  formElements.forEach(element => {
    if (element.type !== "radio" && element.type !== "checkbox" || element.checked) processElement(element);
  });
  console.debug("[AutofillSubmitStatus][FormData]", {
    processedElementCount,
    repeatingGroupFieldCount,
    maxRepeatingGroupIndex,
    terminalNumericKeyCount,
    maxTerminalNumericKeyIndex
  });
  return formData;
}
export function removeEndStrings(url) {
  return url.replace(/(\/autofillWithResume|\/applyManually|\/useMyLastApplication)$/, "");
}
export function findClosestStringId(target, candidates) {
  if (!candidates || candidates.length === 0) return -1;
  const distances = candidates.map(candidate => levenshteinDistance(target, candidate));
  let closestIndex = 0;
  let minDistance = distances[0];
  for (let i = 1; i < distances.length; i++) if (distances[i] < minDistance) {
    minDistance = distances[i];
    closestIndex = i;
  }
  return closestIndex;
}
export function levenshteinDistance(source, target) {
  if (source.length === 0) return target.length;
  if (target.length === 0) return source.length;
  const matrix = [];
  for (let rowIndex = 0; rowIndex <= source.length; rowIndex++) matrix[rowIndex] = [rowIndex];
  for (let colIndex = 0; colIndex <= target.length; colIndex++) matrix[0][colIndex] = colIndex;
  for (let i = 1; i <= source.length; i++) for (let j = 1; j <= target.length; j++) {
    const substitutionCost = source[i - 1] === target[j - 1] ? 0 : 1;
    matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + substitutionCost);
  }
  return matrix[source.length][target.length];
}
