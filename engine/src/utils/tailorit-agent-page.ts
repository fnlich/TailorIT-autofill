import { agentDomains } from "../api/env-resolver";
import { DEFAULT_TAILORIT_ORIGIN } from "../constants/utils";
const getCurrentHref = () => typeof window !== "undefined" && window.location?.href ? window.location.href : DEFAULT_TAILORIT_ORIGIN;
const isAgentPathname = pathname => pathname === "/agent" || pathname.startsWith("/agent/");
export const isTailoritAgentPageUrl = url => {
  try {
    const parsedUrl = new URL(url, getCurrentHref());
    return agentDomains.includes(parsedUrl.hostname) && isAgentPathname(parsedUrl.pathname);
  } catch {
    return false;
  }
};
export const shouldSyncResumeToAutofillOnUrl = url => !isTailoritAgentPageUrl(url);
