import { APPLY_PATH_PATTERN } from "../../constants/sites/oraclecloud";
export function isOracleApplyPath(pathname) {
  return APPLY_PATH_PATTERN.test(pathname);
}
export function isOracleEmailGatePath(pathname) {
  return /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)\/email\/?$/.test(pathname);
}
export function isOracleQuickApplySectionPath(pathname) {
  return /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/section\/\d+(?:\/|$)/.test(pathname);
}
export function isOracleJobDetailPath(pathname) {
  return /(?:^|\/)job\/[^/]+\/?$/.test(pathname) || /(?:^|\/)jobs\/preview\/[^/]+\/?$/.test(pathname);
}
export function normalizeOracleApplyTokenUrl(url) {
  try {
    const parsedUrl = new URL(url);
    const applyMatch = APPLY_PATH_PATTERN.exec(parsedUrl.pathname);
    if (applyMatch) parsedUrl.pathname = parsedUrl.pathname.slice(0, applyMatch.index + applyMatch[0].length);
    parsedUrl.search = "";
    parsedUrl.hash = "";
    return parsedUrl.toString();
  } catch {
    return url.split("?")[0];
  }
}
