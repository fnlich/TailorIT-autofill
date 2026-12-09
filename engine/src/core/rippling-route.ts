import { RIPPLING_HOSTED_JOB_PATH_REGEX, RIPPLING_HOSTED_DETAIL_PATH, RIPPLING_HOSTED_APPLY_PATH } from "../constants/core";
export { RIPPLING_HOSTED_JOB_PATH_REGEX };
export { RIPPLING_HOSTED_DETAIL_PATH };
export { RIPPLING_HOSTED_APPLY_PATH };
export function matchesRipplingApplicationSender(pageUrl, senderUrl) {
  if (pageUrl.origin !== "https://ats.rippling.com" || senderUrl.origin !== pageUrl.origin || pageUrl.username || pageUrl.password || senderUrl.username || senderUrl.password || !RIPPLING_HOSTED_APPLY_PATH.test(pageUrl.pathname)) return false;
  const applyPath = pageUrl.pathname.replace(/\/$/, "");
  const senderPath = senderUrl.pathname.replace(/\/$/, "");
  return senderPath === applyPath || senderPath === applyPath.slice(0, -6);
}
