import { JOB_ID_PARAM } from "../constants/core";
export function isWorkdayCareerHost(hostname) {
  const lowerHostname = hostname.toLowerCase();
  return lowerHostname.endsWith(".myworkdayjobs.com") || lowerHostname.endsWith(".myworkdayjobs-impl.com") || lowerHostname.endsWith(".myworkdaysite.com") || lowerHostname.endsWith(".myworkday.com");
}
function getSameOriginRedirectUrl(url) {
  const redirectValues = url.searchParams.getAll("redirect");
  if (redirectValues.length !== 1 || !redirectValues[0]) return null;
  try {
    const redirectUrl = new URL(redirectValues[0], url.origin);
    return redirectUrl.origin === url.origin ? redirectUrl : null;
  } catch {
    return null;
  }
}
function getNormalizedPathname(url) {
  return url.pathname.replace(/^\/[a-z]{2}-[a-z]{2}(?=\/)/i, "").replace(/\/+$/, "");
}
function getSiteBasePath(url) {
  const pathname = getNormalizedPathname(url);
  return url.hostname.endsWith(".myworkdaysite.com") ? pathname.match(/^\/recruiting\/[^/]+\/[^/]+(?=\/|$)/)?.[0] : pathname.match(/^\/[^/]+(?=\/|$)/)?.[0];
}
function parseWorkdayJobUrl(url) {
  if (url.protocol !== "https:" || !isWorkdayCareerHost(url.hostname) || url.port || url.username || url.password) return null;
  const sitePath = getSiteBasePath(url);
  if (!sitePath) return null;
  const remainingPath = getNormalizedPathname(url).slice(sitePath.length);
  const jobPathMatch = /^\/job\/(.+?)(?:\/apply(?:\/[^/]+)?)?$/.exec(remainingPath);
  if (!jobPathMatch || jobPathMatch[1] === "apply") return null;
  const jobPath = jobPathMatch[1];
  const lastSegment = jobPath.split("/").at(-1) || "";
  const requisitionId = /(?:^|_)((?:[a-z]+-?)?\d+(?:-\d+)?)$/i.exec(lastSegment)?.[1];
  return {
    origin: url.origin,
    site: sitePath,
    posting: requisitionId ? `req:${requisitionId.toLowerCase()}` : `path:${jobPath}`
  };
}
export function readWorkdayJobIdentity(url, fallbackUrl?) {
  if (url.protocol !== "https:" || !isWorkdayCareerHost(url.hostname) || url.port || url.username || url.password) return null;
  let identity = parseWorkdayJobUrl(url);
  if (!identity) {
    const sitePath = getSiteBasePath(url);
    if (!sitePath || !/^\/login(?:\/(?:ok|error))?$/.test(getNormalizedPathname(url).slice(sitePath.length))) return null;
    let redirectUrl = getSameOriginRedirectUrl(url);
    if (!redirectUrl && !url.searchParams.has("redirect") && fallbackUrl) try {
      redirectUrl = new URL(fallbackUrl);
    } catch {
      return null;
    }
    if (redirectUrl) identity = parseWorkdayJobUrl(redirectUrl);
    if (identity?.origin !== url.origin || identity?.site !== sitePath) return null;
  }
  return identity ? JSON.stringify([identity.origin, identity.site, identity.posting]) : null;
}
function readJrIdParam(url) {
  const jrIdValues = url.searchParams.getAll(JOB_ID_PARAM);
  if (jrIdValues.length !== 1) return null;
  const jrId = jrIdValues[0].trim();
  return jrId || null;
}
export function resolveWorkdayJobId(input) {
  let url;
  try {
    url = input instanceof URL ? input : new URL(input);
  } catch {
    return null;
  }
  if (!isWorkdayCareerHost(url.hostname) || url.searchParams.getAll(JOB_ID_PARAM).length > 1) return null;
  const jrId = readJrIdParam(url);
  if (jrId) return jrId;
  const redirectUrl = getSameOriginRedirectUrl(url);
  return redirectUrl ? readJrIdParam(redirectUrl) : null;
}
