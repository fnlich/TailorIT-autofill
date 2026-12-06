var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isLinkedinDomain(url) {
  let linkedinDomainPattern = /^https:\/\/(www\.)?linkedin\.com\//;
  return linkedinDomainPattern.test(url)
}
function isLinkedinJobListPage(url) {
  let jobListPagePattern = /^https:\/\/(www\.)?linkedin\.com\/jobs\/(search|search-results|collections)(?:\/.*|\?.*)?$/;
  return jobListPagePattern.test(url)
}
function isLinkedinJobDetailPage(url) {
  let jobDetailPagePattern = /^https:\/\/(www\.)?linkedin\.com\/jobs\/view\/(?:[^/?#]*-)?\d+(?:[/?#]|$)/;
  return jobDetailPagePattern.test(url)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isLinkedinDomain", () => isLinkedinDomain),
  parcelHelpers.export(exports, "isLinkedinJobListPage", () => isLinkedinJobListPage),
  parcelHelpers.export(exports, "isLinkedinJobDetailPage", () => isLinkedinJobDetailPage),
  parcelHelpers.export(
    exports,
    "LINKEDIN_PRELOAD_IFRAME_SRC",
    () => LINKEDIN_PRELOAD_IFRAME_SRC
  ),
  parcelHelpers.export(exports, "isLinkedinPreloadIframe", () => isLinkedinPreloadIframe),
  parcelHelpers.export(exports, "getLinkedinJobIdFromUrl", () => getLinkedinJobIdFromUrl),
  parcelHelpers.export(exports, "getCurrentJobId", () => getCurrentJobId);
let LINKEDIN_PRELOAD_IFRAME_SRC = "https://www.linkedin.com/preload/";
function isLinkedinPreloadIframe() {
  if (window.self === window.top) return false;
  let hostIframe = window.frameElement;
  return hostIframe?.tagName === "IFRAME" && hostIframe.src === LINKEDIN_PRELOAD_IFRAME_SRC
}
function getLinkedinJobIdFromUrl(url) {
  let searchParams = new URLSearchParams(new URL(url).search),
    currentJobId = searchParams.get("currentJobId");
  return currentJobId || (url.match(/\/jobs\/view\/(?:[^/?#]*-)?(\d+)(?:[/?#]|$)/)?.[1] ?? null)
}
function getCurrentJobId() {
  return getLinkedinJobIdFromUrl(window.top.location.href)
}
