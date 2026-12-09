// loaded here as the reference loaded it (what this module read from it is in constants/ now)
import "./rippling-route";
// loaded here as the reference loaded it (what this module read from it is in constants/ now)
import "./paycor-route";
import { MatchPattern } from "@webext-core/match-patterns";
import { PINPOINTHQ_CAREERS_CDN, EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE, EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX, SITE_REGISTRY } from "../constants/core";
export { PINPOINTHQ_CAREERS_CDN };
export { EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE };
export function isEightfoldCareerHubJobPath(pathname) {
  return EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX.test(pathname);
}
export { SITE_REGISTRY };
function getHostFromPattern(pattern) {
  const hostMatch = /^[^:]+:\/\/([^/]+)/.exec(pattern);
  if (!hostMatch) return null;
  const host = hostMatch[1];
  return host && host !== "*" ? host.startsWith("*.") ? host.slice(2) : host : null;
}
const UNCONSTRAINED_SITE_CONFIGS = Object.values(SITE_REGISTRY).filter((siteConfig: Record<string, any>) => !siteConfig.pathRegex && !siteConfig.urlRegex);
export const SUPPORT_DOMAINS = UNCONSTRAINED_SITE_CONFIGS.flatMap((siteConfig: Record<string, any>) => siteConfig.domains ?? []);
export const SUPPORT_PATTERNS = UNCONSTRAINED_SITE_CONFIGS.flatMap((siteConfig: Record<string, any>) => siteConfig.patterns ?? []).map(pattern => new MatchPattern(pattern));
export const SUPPORT_HOSTS = Array.from(new Set(Object.values(SITE_REGISTRY).flatMap((siteConfig: Record<string, any>) => [...(siteConfig.domains ?? []), ...(siteConfig.patterns ?? []).map(getHostFromPattern).filter(host => host !== null)])));
export const CONSTRAINED_SITE_RULES = Object.values(SITE_REGISTRY).filter((siteConfig: Record<string, any>) => typeof siteConfig.pathRegex === "string" && siteConfig.pathRegex.length > 0 || typeof siteConfig.urlRegex === "string" && siteConfig.urlRegex.length > 0).map((siteConfig: Record<string, any>) => ({
  domains: siteConfig.domains ?? [],
  patterns: (siteConfig.patterns ?? []).map(pattern => new MatchPattern(pattern)),
  pageSourceKeyword: siteConfig.constrainPageSource ? siteConfig.pageSourceKeyword : undefined,
  pageSourceDomain: siteConfig.constrainPageSource ? siteConfig.pageSourceDomain : undefined,
  pathRegex: siteConfig.pathRegex ? new RegExp(siteConfig.pathRegex) : undefined,
  urlRegex: siteConfig.urlRegex ? new RegExp(siteConfig.urlRegex) : undefined
}));
export const IFRAME_CHECK_PATTERN = Object.values(SITE_REGISTRY).flatMap((siteConfig: Record<string, any>) => siteConfig.iframeDomains ?? []);
export const PAGE_SOURCE_ATS_LIST = Object.values(SITE_REGISTRY).filter((siteConfig: Record<string, any>) => siteConfig.pageSourceKeyword && siteConfig.pageSourceDomain).map((siteConfig: Record<string, any>) => [siteConfig.pageSourceKeyword, siteConfig.pageSourceDomain]);
export const IFRAME_ONLY_DOMAINS = Object.values(SITE_REGISTRY).filter((siteConfig: Record<string, any>) => siteConfig.iframeOnly).flatMap((siteConfig: Record<string, any>) => siteConfig.domains ?? []);
export const QUERY_PARAM_LIST = Object.values(SITE_REGISTRY).flatMap((siteConfig: Record<string, any>) => siteConfig.queryParams ?? []);
