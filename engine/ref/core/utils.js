var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "clearIframeLoadedStateForTest",
    () => clearIframeLoadedStateForTest
  ),
  parcelHelpers.export(
    exports,
    "markIframeLoadedFromMessage",
    () => markIframeLoadedFromMessage
  ),
  parcelHelpers.export(
    exports,
    "observeSupportedAutofillIframe",
    () => observeSupportedAutofillIframe
  ),
  parcelHelpers.export(
    exports,
    "shouldActivateDynamicIframeSupport",
    () => shouldActivateDynamicIframeSupport
  ),
  parcelHelpers.export(exports, "startIframeAutoFill", () => startIframeAutoFill),
  parcelHelpers.export(exports, "shouldStartIframeAutofill", () => shouldStartIframeAutofill),
  parcelHelpers.export(exports, "checkIframeCoverLetter", () => checkIframeCoverLetter),
  parcelHelpers.export(exports, "updateIframeUserInfo", () => updateIframeUserInfo),
  parcelHelpers.export(exports, "focusIframeLabel", () => focusIframeLabel),
  parcelHelpers.export(exports, "focusIframeSectionResult", () => focusIframeSectionResult),
  parcelHelpers.export(exports, "submitAgentApplication", () => submitAgentApplication),
  parcelHelpers.export(exports, "cancelIframeAutofill", () => cancelIframeAutofill),
  parcelHelpers.export(exports, "skipIframeAutofill", () => skipIframeAutofill),
  parcelHelpers.export(exports, "isDomainMatch", () => isDomainMatch),
  parcelHelpers.export(exports, "matchesAnyDomain", () => matchesAnyDomain),
  parcelHelpers.export(exports, "checkPageSourceContains", () => checkPageSourceContains),
  parcelHelpers.export(exports, "isDomainOrEmbedded", () => isDomainOrEmbedded),
  parcelHelpers.export(exports, "isExcludedPage", () => isExcludedPage),
  parcelHelpers.export(exports, "checkSupportDomain", () => checkSupportDomain),
  parcelHelpers.export(exports, "checkSupportStatus", () => checkSupportStatus),
  parcelHelpers.export(exports, "checkSupportDomainLevel", () => checkSupportDomainLevel),
  parcelHelpers.export(exports, "checkSupportIframeSrc", () => checkSupportIframeSrc),
  parcelHelpers.export(
    exports,
    "shouldSkipAutofillIframeSrc",
    () => shouldSkipAutofillIframeSrc
  ),
  parcelHelpers.export(exports, "getExtensionVersion", () => getExtensionVersion),
  parcelHelpers.export(
    exports,
    "collectFormDataWithRepeatingGroups",
    () => collectFormDataWithRepeatingGroups
  ),
  parcelHelpers.export(exports, "removeEndStrings", () => removeEndStrings),
  parcelHelpers.export(exports, "findClosestStringId", () => findClosestStringId),
  parcelHelpers.export(exports, "levenshteinDistance", () => levenshteinDistance);
var _icimsNativePage = require("./icims-native-page"),
  _icimsAuth = require("~core/icims-auth"),
  _autofillInvocation = require("./autofill-invocation"),
  _careerplugValidation = require("./careerplug-validation"),
  _avaturePortal = require("./avature-portal"),
  _avatureRoute = require("./avature-route"),
  _paycorRoute = require("./paycor-route"),
  _icimsBranded = require("./icims-branded"),
  _enums = require("~enums"),
  _supportedSites = require("./supported-sites");
let iframeLoadedByWindow = new WeakMap,
  DEFAULT_INITIAL_DELAY_MS = 2e3,
  DEFAULT_POLL_INTERVAL_MS = 500,
  DEFAULT_TIMEOUT_MS = 1e4;
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
function clearIframeLoadedStateForTest() {
  iframeLoadedByWindow = new WeakMap
}
function markIframeLoadedFromMessage(sourceWindow, url) {
  "undefined" != typeof window && (window.iframeLoaded = true),
    sourceWindow
      && "object" == typeof sourceWindow
      && iframeLoadedByWindow.set(sourceWindow, { url: url, loadedAt: Date.now() })
}
function isAutofillableIframeUrl(url) {
  return !url || checkSupportIframeSrc(url) && !shouldSkipAutofillIframeSrc(url)
}
function hasIframeLoadedSince(iframe, sinceTimestamp) {
  let contentWindow = iframe.contentWindow;
  if (!contentWindow) return false;
  let loadedState = iframeLoadedByWindow.get(contentWindow);
  return !!loadedState && !(loadedState.loadedAt < sinceTimestamp) && isAutofillableIframeUrl(loadedState.url)
}
function isElementVisible(element) {
  if (false === element.isConnected) return false;
  for (let currentElement = element; currentElement; currentElement = currentElement.parentElement) {
    if (currentElement.hidden
      || currentElement.getAttribute?.("aria-hidden") === "true"
      || currentElement.getAttribute?.("inert") != null)
      return false;
    let view = currentElement.ownerDocument?.defaultView;
    if (view) {
      let computedStyle = view.getComputedStyle(currentElement);
      if ("none" === computedStyle.display || "hidden" === computedStyle.visibility || "collapse" === computedStyle.visibility) return false
    }
  }
  return true
}
function getSupportedIframes() {
  let iframes = document.getElementsByTagName("iframe");
  return Array.from(iframes)
    .filter(iframe => isElementVisible(iframe)
      && iframe.src
      && checkSupportIframeSrc(iframe.src)
      && !shouldSkipAutofillIframeSrc(iframe.src))
}
function observeSupportedAutofillIframe(onSupportedIframe) {
  if ("undefined" == typeof window || "undefined" == typeof document) return () => {};
  let checkSupportedIframes = () => {
      (getSupportedIframes().length > 0
          || (0, _careerplugValidation.isCareerplugValidationPage)(window.location?.href || ""))
        && onSupportedIframe()
    },
    handleMessage = event => {
      if (event.data?.type !== _enums.IFRAME_EVENTS.IFRAME_LOADED) return;
      let matchingIframe = getSupportedIframes().find(iframe => iframe.contentWindow === event.source);
      matchingIframe && onSupportedIframe()
    },
    mutationObserver = "undefined" != typeof MutationObserver && document.documentElement
      ? new MutationObserver(checkSupportedIframes)
      : null;
  return mutationObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["src", "hidden", "aria-hidden", "inert", "style", "class"],
    childList: true,
    subtree: true
  }),
    window.addEventListener("message", handleMessage),
    checkSupportedIframes(),
    () => {
      mutationObserver?.disconnect(),
        window.removeEventListener("message", handleMessage)
    }
}
function shouldActivateDynamicIframeSupport(activationState) {
  return activationState.isSupportedNow && !activationState.hasActivated
}
function waitForIframeLoaded(iframe, onLoaded, options) {
  let startedAt = Date.now(),
    initialSrc = iframe.src,
    initialContentWindow = iframe.contentWindow;
  return new Promise(resolve => {
    let isSettled = false,
      intervalId = null,
      timeoutId = null,
      clearTimers = () => {
        intervalId && clearInterval(intervalId),
          timeoutId && clearTimeout(timeoutId)
      },
      settle = result => {
        isSettled || (isSettled = true, clearTimers(), resolve(result))
      },
      poll = () => {
        if (!isSettled) {
          if (!options.shouldContinue()
            || iframe.src !== initialSrc
            || iframe.contentWindow !== initialContentWindow
            || !isElementVisible(iframe)) {
            settle(false);
            return
          }
          if (hasIframeLoadedSince(iframe, startedAt)) {
            onLoaded(iframe), settle(true);
            return
          }
          iframe.contentWindow?.postMessage(
            { type: _enums.IFRAME_EVENTS.REQUEST_IFRAME_LOADED, url: iframe.src },
            "*"
          )
        }
      };
    poll(),
      isSettled
        || (intervalId = setInterval(poll, options.pollIntervalMs),
          timeoutId = setTimeout(() => settle(false), options.timeoutMs))
  })
}
async function postToSupportedIframes(sendMessage, options = {}) {
  if (options.shouldContinue?.() === false) return false;
  let iframes = getSupportedIframes();
  if (!iframes.length) return false;
  let waitOptions = {
      pollIntervalMs: options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      shouldContinue: options.shouldContinue ?? (() => true)
    },
    results = await Promise.all(iframes.map(iframe => waitForIframeLoaded(iframe, sendMessage, waitOptions)));
  return results.some(Boolean)
}
let startIframeAutoFill = async(fromAgent = false, options = {}) => {
  let invocation = options.invocation ?? (0, _autofillInvocation.createAutofillInvocation)(fromAgent ? "agent" : "manual");
  return await sleep(options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS),
    postToSupportedIframes(
      iframe => {
        iframe.contentWindow?.postMessage(
          {
            type: _enums.IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
            data: { timestamp: Date.now(), invocation: invocation, fromAgent: fromAgent },
            url: iframe.src
          },
          "*"
        )
      },
      options
    )
};
function shouldStartIframeAutofill(siteDomain) {
  if (!siteDomain) return true;
  try {
    let currentUrl = new URL(window.location.href),
      normalizedPath = currentUrl.pathname.replace(/\/+$/, ""),
      isNativeApplyPage = isDomainMatch(currentUrl.hostname, siteDomain)
        && ("/careers/apply" === normalizedPath
          || /^\/careers\/apply\/[^/]+$/.test(normalizedPath)
          || /^\/careers\/job\/[^/]+\/apply$/.test(normalizedPath)
          || "/careerhub/explore/jobs/apply" === normalizedPath && !!currentUrl.searchParams.get("pid"));
    return !isNativeApplyPage
  } catch {
    return true
  }
}
let checkIframeCoverLetter = () => {
    setTimeout(
      () => {
        postToSupportedIframes(iframe => {
          iframe.contentWindow?.postMessage(
            {
              type: _enums.IFRAME_EVENTS.CHECK_IFRAME_COVER_LETTER,
              data: { timestamp: Date.now() },
              url: iframe.src
            },
            "*"
          )
        })
      },
      2e3
    )
  },
  updateIframeUserInfo = userInfo => {
    postToSupportedIframes(iframe => {
      iframe.contentWindow?.postMessage(
        {
          type: _enums.IFRAME_EVENTS.UPDATE_IFRAME_DATA,
          data: userInfo,
          url: iframe.src
        },
        "*"
      )
    })
  },
  focusIframeLabel = labelData => {
    postToSupportedIframes(iframe => {
      iframe.contentWindow?.postMessage(
        {
          type: _enums.IFRAME_EVENTS.FOCUS_IFRAME_LABEL,
          data: labelData,
          url: iframe.src
        },
        "*"
      )
    })
  };
function focusIframeSectionResult(sectionResult) {
  if ("undefined" != typeof document)
    for (let iframe of getSupportedIframes()) {
      let targetOrigin = new URL(iframe.src).origin;
      iframe.contentWindow?.postMessage(
        {
          type: _enums.IFRAME_EVENTS.FOCUS_IFRAME_SECTION_RESULT,
          data: sectionResult,
          url: iframe.src
        },
        targetOrigin
      )
    }
}
let submitAgentApplication = () => {
    postToSupportedIframes(iframe => {
      iframe.contentWindow?.postMessage(
        { type: _enums.IFRAME_EVENTS.SUBMIT_APPLICATION, url: iframe.src },
        "*"
      )
    })
  },
  cancelIframeAutofill = () => {
    postToSupportedIframes(iframe => {
      iframe.contentWindow?.postMessage(
        { type: _enums.IFRAME_EVENTS.CANCEL_AUTO_FILL, url: iframe.src },
        "*"
      )
    })
  },
  skipIframeAutofill = () => {
    postToSupportedIframes(iframe => {
      iframe.contentWindow?.postMessage(
        { type: _enums.IFRAME_EVENTS.SKIP_AUTO_FILL, url: iframe.src },
        "*"
      )
    })
  };
function isDomainMatch(hostname, domain) {
  return hostname === domain || hostname.endsWith("." + domain)
}
function matchesAnyDomain(hostname, domains) {
  return domains.some(domain => isDomainMatch(hostname, domain))
}
function checkPageSourceContains(keyword) {
  if ("undefined" == typeof document) return false;
  let selector = `script[src*="${keyword}"], link[href*="${keyword}"]`;
  return null !== document.querySelector(selector)
}
function isDomainOrEmbedded(hostname, domain, pageSourceKeyword) {
  return isDomainMatch(hostname, domain) || checkPageSourceContains(pageSourceKeyword ?? domain)
}
function hasEmbeddedAtsSource(hostname) {
  return (0, _supportedSites.PAGE_SOURCE_ATS_LIST).some(([keyword, atsDomain]) => !isDomainMatch(hostname, atsDomain) && checkPageSourceContains(keyword))
}
function matchesSiteRule(url, hostname, rule) {
  let matchesDomain = rule.domains.some(domain => isDomainMatch(hostname, domain)),
    matchesPattern = rule.patterns.some(pattern => pattern.includes(url.href)),
    matchesPageSource = !!(rule.pageSourceKeyword
      && rule.pageSourceDomain
      && !isDomainMatch(hostname, rule.pageSourceDomain)
      && checkPageSourceContains(rule.pageSourceKeyword));
  return matchesDomain || matchesPattern || matchesPageSource
}
function matchesRuleRoute(url, rule) {
  if (rule.domains.includes(_paycorRoute.PAYCOR_HOST)) return (0, _paycorRoute.isPaycorJobUrl)(url);
  if (rule.domains.includes("careerplug.com") && /^\/jobs\/\d+\/apps\/?$/.test(url.pathname))
    return (0, _careerplugValidation.isCareerplugValidationPage)(url.href);
  let pathWithQueryAndHash = `${url.pathname}${url.search}${url.hash}`;
  return (rule.pathRegex?.test(url.pathname) ?? false) || (rule.urlRegex?.test(pathWithQueryAndHash) ?? false)
}
function matchesConstrainedSite(url, hostname) {
  return (0, _supportedSites.CONSTRAINED_SITE_RULES).some(rule => !!matchesSiteRule(url, hostname, rule) && matchesRuleRoute(url, rule))
}
function isConstrainedRouteMismatch(url, hostname) {
  return !(0, _icimsAuth.getIcimsAuthPageMode)(url.href)
    && (0, _supportedSites.CONSTRAINED_SITE_RULES).some(rule => matchesSiteRule(url, hostname, rule) && !matchesRuleRoute(url, rule))
}
function isSupportedUrl(url, hostname) {
  return !!((0, _icimsAuth.getIcimsAuthPageMode)(url.href) || (0, _avatureRoute.isWayfairAvatureApplicationUrl)(url))
    || !(0, _supportedSites.CONSTRAINED_SITE_RULES).some(rule => rule.pageSourceKeyword && matchesSiteRule(url, hostname, rule) && !matchesRuleRoute(url, rule))
      && ((0, _supportedSites.SUPPORT_DOMAINS).some(domain => isDomainMatch(hostname, domain))
        || (0, _supportedSites.SUPPORT_PATTERNS).some(pattern => pattern.includes(url.href))
        || matchesConstrainedSite(url, hostname)
        || hasEmbeddedAtsSource(hostname)
        || "undefined" != typeof document
          && (!!(0, _icimsBranded.readIcimsBrandedJob)(document, url.href)
            || (0, _avaturePortal.readAvaturePortal)(document, url.href)))
}
function isSupportedPage(url, hostname) {
  return !isConstrainedRouteMismatch(url, hostname)
    && (isSupportedUrl(url, hostname)
      || (0, _supportedSites.QUERY_PARAM_LIST).some(queryParam => url.searchParams.has(queryParam)))
}
function createExcludedPathRegex(pathSegment) {
  return RegExp(`/${pathSegment}(?=/|$)`, "i")
}
let EXCLUDED_PATH_PATTERNS = [
  "confirmation", "applyConfirmation", "careers/chatbot", "success(?:ful)?", "thank[_-]?you",
  "thanks", "SuccessfulRegistration"
].map(createExcludedPathRegex);
function isExcludedPage(url) {
  return EXCLUDED_PATH_PATTERNS.some(pattern => pattern.test(url.pathname))
}
function checkSupportDomain() {
  let currentUrl = new URL(window.location.href);
  if ((0, _icimsNativePage.isIcimsNativeApplicationPage)(currentUrl.href, document)
    || (0, _icimsAuth.getIcimsAuthPageMode)(currentUrl.href))
    return true;
  if (isExcludedPage(currentUrl)) return false;
  let hostname = currentUrl.hostname;
  return !(0, _supportedSites.IFRAME_ONLY_DOMAINS).some(domain => isDomainMatch(hostname, domain))
    && isSupportedUrl(currentUrl, hostname)
}
function checkSupportStatus(url) {
  try {
    let targetUrl = url || new URL(window.location.href);
    if (isExcludedPage(targetUrl)) return false;
    let hostname = targetUrl.hostname;
    if (isConstrainedRouteMismatch(targetUrl, hostname)) return false;
    if (isSupportedPage(targetUrl, hostname)) return true;
    if ((0, _supportedSites.IFRAME_CHECK_PATTERN).some(domain => isDomainMatch(hostname, domain))) return false;
    let iframes = document.getElementsByTagName("iframe");
    for (let iframe of iframes) if (iframe.src && checkSupportIframeSrc(iframe.src)) return true;
    return false
  } catch (error) {
    return console.error("checkSupportStatus error:", error), false
  }
}
function checkSupportDomainLevel(url) {
  try {
    let targetUrl = url || new URL(window.location.href);
    return matchesAnyDomain(targetUrl.hostname, _supportedSites.SUPPORT_HOSTS)
      || "undefined" != typeof document
        && (!!(0, _icimsBranded.readIcimsBrandedJob)(document, targetUrl.href)
          || (0, _avaturePortal.readAvaturePortal)(document, targetUrl.href))
  } catch (error) {
    return console.error("checkSupportDomainLevel error:", error), false
  }
}
function checkSupportIframeSrc(src) {
  if (!src) return false;
  try {
    let srcUrl = new URL(src);
    if (isExcludedPage(srcUrl)) return false
  } catch {}
  return (0, _supportedSites.IFRAME_CHECK_PATTERN).some(iframeDomain => iframeDomain === _paycorRoute.PAYCOR_HOST ? (0, _paycorRoute.isPaycorJobUrl)(src) : src.includes(iframeDomain))
}
function shouldSkipAutofillIframeSrc(src) {
  if (!src) return false;
  try {
    let srcUrl = new URL(src, "https://invalid.local"),
      calledFrom = (srcUrl.searchParams.get("calledFrom") || "").toLowerCase();
    return isDomainMatch(srcUrl.hostname, "brassring.com")
      && /^\/TGNewUI\/Profile\/Home\/ProfileBuilder$/i.test(srcUrl.pathname)
      && ("resume" === calledFrom || "coverletter" === calledFrom)
  } catch {
    return false
  }
}
function getExtensionVersion() {
  return "undefined" == typeof chrome ? "" : chrome?.runtime?.getManifest?.()?.version ?? ""
}
function collectFormDataWithRepeatingGroups() {
  let formData = {},
    processedElementCount = 0,
    repeatingGroupFieldCount = 0,
    maxRepeatingGroupIndex = -1,
    terminalNumericKeyCount = 0,
    maxTerminalNumericKeyIndex = -1;
  function parseRepeatingGroupName(name) {
    let match = name.match(/(.*)\[(\d+)\](.+)/);
    if (!match) return null;
    let fieldName = match[3].replace(/^\[|\]$/g, "");
    return fieldName ? {
      groupName: match[1],
      index: Number.parseInt(match[2], 10),
      fieldName: fieldName
    } : null
  }
  function parseTerminalNumericIndex(name) {
    let match = name.match(/\[(\d+)\]$/);
    return match ? Number.parseInt(match[1], 10) : null
  }
  function getFieldLabel(field) {
    let labelElement = field.labels ? field.labels[0] : null;
    if (labelElement || field.id && (labelElement = document.querySelector(`label[for="${field.id}"]`)))
      return labelElement.textContent.trim();
    let parentElement = field.parentElement;
    return "LABEL" === parentElement.tagName ? parentElement.textContent.trim() : field.name || ""
  }
  let formElements = Array.from(document.querySelectorAll("input, select, textarea")),
    checkboxGroupsByForm = new Map;
  for (let element of formElements) {
    if ("checkbox" !== element.type || !element.name || !element.form) continue;
    let formCheckboxGroups = checkboxGroupsByForm.get(element.form);
    formCheckboxGroups || (formCheckboxGroups = new Map,
      checkboxGroupsByForm.set(element.form, formCheckboxGroups));
    let checkboxGroup = formCheckboxGroups.get(element.name) || [];
    checkboxGroup.push(element),
      formCheckboxGroups.set(element.name, checkboxGroup)
  }
  let processedCheckboxGroups = new Set;
  function processElement(element) {
    let name = element.name,
      checkboxGroup = element.form ? checkboxGroupsByForm.get(element.form)?.get(name) : undefined,
      isCheckboxGroup = "checkbox" === element.type && checkboxGroup?.length > 1;
    if (isCheckboxGroup) {
      if (processedCheckboxGroups.has(checkboxGroup)) return;
      processedCheckboxGroups.add(checkboxGroup)
    }
    let value = isCheckboxGroup
        ? checkboxGroup.filter(checkbox => checkbox.checked).map(checkbox => checkbox.value)
        : "checkbox" === element.type
          ? element.checked
          : element.tagName?.toLowerCase() === "select" && element.multiple
            ? Array.from(element.selectedOptions).map(option => option.value)
            : element.value,
      label = getFieldLabel(element);
    processedElementCount += 1;
    let groupInfo = parseRepeatingGroupName(name);
    if (groupInfo) {
      let{ groupName: groupName, index: index, fieldName: fieldName } = groupInfo;
      repeatingGroupFieldCount += 1,
        maxRepeatingGroupIndex = Math.max(maxRepeatingGroupIndex, index),
        formData[groupName] || (formData[groupName] = []),
        formData[groupName][index] || (formData[groupName][index] = {}),
        formData[groupName][index][fieldName] = { value: value, label: label }
    } else {
      let terminalIndex = parseTerminalNumericIndex(name);
      null !== terminalIndex
        && (terminalNumericKeyCount += 1,
          maxTerminalNumericKeyIndex = Math.max(maxTerminalNumericKeyIndex, terminalIndex)),
        formData[name] = { value: value, label: label }
    }
  }
  return formElements.forEach(element => {
    ("radio" !== element.type && "checkbox" !== element.type || element.checked) && processElement(element)
  }),
    console.debug("[AutofillSubmitStatus][FormData]", {
      processedElementCount: processedElementCount,
      repeatingGroupFieldCount: repeatingGroupFieldCount,
      maxRepeatingGroupIndex: maxRepeatingGroupIndex,
      terminalNumericKeyCount: terminalNumericKeyCount,
      maxTerminalNumericKeyIndex: maxTerminalNumericKeyIndex
    }),
    formData
}
function removeEndStrings(url) {
  return url.replace(/(\/autofillWithResume|\/applyManually|\/useMyLastApplication)$/, "")
}
function findClosestStringId(target, candidates) {
  if (!candidates || 0 === candidates.length) return -1;
  let distances = candidates.map(candidate => levenshteinDistance(target, candidate)),
    closestIndex = 0,
    minDistance = distances[0];
  for (let i = 1; i < distances.length; i++)
    distances[i] < minDistance && (minDistance = distances[i], closestIndex = i);
  return closestIndex
}
function levenshteinDistance(source, target) {
  if (0 === source.length) return target.length;
  if (0 === target.length) return source.length;
  let matrix = [];
  for (let rowIndex = 0; rowIndex <= source.length; rowIndex++) matrix[rowIndex] = [rowIndex];
  for (let colIndex = 0; colIndex <= target.length; colIndex++) matrix[0][colIndex] = colIndex;
  for (let i = 1; i <= source.length; i++)
    for (let j = 1; j <= target.length; j++) {
      let substitutionCost = source[i - 1] === target[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + substitutionCost)
    }
  return matrix[source.length][target.length]
}
