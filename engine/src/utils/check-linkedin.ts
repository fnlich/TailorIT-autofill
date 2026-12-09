import { LINKEDIN_PRELOAD_IFRAME_SRC, LINKEDIN_DOMAIN_PATTERN, JOB_LIST_PAGE_PATTERN, JOB_DETAIL_PAGE_PATTERN } from "../constants/utils";
export function isLinkedinDomain(url) {
  return LINKEDIN_DOMAIN_PATTERN.test(url);
}
export function isLinkedinJobListPage(url) {
  return JOB_LIST_PAGE_PATTERN.test(url);
}
export function isLinkedinJobDetailPage(url) {
  return JOB_DETAIL_PAGE_PATTERN.test(url);
}
export { LINKEDIN_PRELOAD_IFRAME_SRC };
export function isLinkedinPreloadIframe() {
  if (window.self === window.top) return false;
  const hostIframe = window.frameElement as HTMLIFrameElement;
  return hostIframe?.tagName === "IFRAME" && hostIframe.src === LINKEDIN_PRELOAD_IFRAME_SRC;
}
export function getLinkedinJobIdFromUrl(url) {
  const searchParams = new URLSearchParams(new URL(url).search);
  const currentJobId = searchParams.get("currentJobId");
  return currentJobId || (url.match(/\/jobs\/view\/(?:[^/?#]*-)?(\d+)(?:[/?#]|$)/)?.[1] ?? null);
}
export function getCurrentJobId() {
  return getLinkedinJobIdFromUrl(window.top.location.href);
}
