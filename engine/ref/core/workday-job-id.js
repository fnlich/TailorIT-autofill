var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isWorkdayCareerHost", () => isWorkdayCareerHost),
  parcelHelpers.export(exports, "readWorkdayJobIdentity", () => readWorkdayJobIdentity),
  parcelHelpers.export(exports, "resolveWorkdayJobId", () => resolveWorkdayJobId);
let TI_ID_PARAM = "ti_id";
function isWorkdayCareerHost(hostname) {
  let lowerHostname = hostname.toLowerCase();
  return lowerHostname.endsWith(".myworkdayjobs.com")
    || lowerHostname.endsWith(".myworkdayjobs-impl.com")
    || lowerHostname.endsWith(".myworkdaysite.com")
    || lowerHostname.endsWith(".myworkday.com")
}
function getSameOriginRedirectUrl(url) {
  let redirectValues = url.searchParams.getAll("redirect");
  if (1 !== redirectValues.length || !redirectValues[0]) return null;
  try {
    let redirectUrl = new URL(redirectValues[0], url.origin);
    return redirectUrl.origin === url.origin ? redirectUrl : null
  } catch {
    return null
  }
}
function getNormalizedPathname(url) {
  return url.pathname.replace(/^\/[a-z]{2}-[a-z]{2}(?=\/)/i, "").replace(/\/+$/, "")
}
function getSiteBasePath(url) {
  let pathname = getNormalizedPathname(url);
  return url.hostname.endsWith(".myworkdaysite.com")
    ? pathname.match(/^\/recruiting\/[^/]+\/[^/]+(?=\/|$)/)?.[0]
    : pathname.match(/^\/[^/]+(?=\/|$)/)?.[0]
}
function parseWorkdayJobUrl(url) {
  if ("https:" !== url.protocol || !isWorkdayCareerHost(url.hostname) || url.port || url.username || url.password) return null;
  let sitePath = getSiteBasePath(url);
  if (!sitePath) return null;
  let remainingPath = getNormalizedPathname(url).slice(sitePath.length),
    jobPathMatch = /^\/job\/(.+?)(?:\/apply(?:\/[^/]+)?)?$/.exec(remainingPath);
  if (!jobPathMatch || "apply" === jobPathMatch[1]) return null;
  let jobPath = jobPathMatch[1],
    lastSegment = jobPath.split("/").at(-1) || "",
    requisitionId = /(?:^|_)((?:[a-z]+-?)?\d+(?:-\d+)?)$/i.exec(lastSegment)?.[1];
  return {
    origin: url.origin,
    site: sitePath,
    posting: requisitionId ? `req:${requisitionId.toLowerCase()}` : `path:${jobPath}`
  }
}
function readWorkdayJobIdentity(url, fallbackUrl) {
  if ("https:" !== url.protocol || !isWorkdayCareerHost(url.hostname) || url.port || url.username || url.password) return null;
  let identity = parseWorkdayJobUrl(url);
  if (!identity) {
    let sitePath = getSiteBasePath(url);
    if (!sitePath || !/^\/login(?:\/(?:ok|error))?$/.test(getNormalizedPathname(url).slice(sitePath.length))) return null;
    let redirectUrl = getSameOriginRedirectUrl(url);
    if (!redirectUrl && !url.searchParams.has("redirect") && fallbackUrl) try {
      redirectUrl = new URL(fallbackUrl)
    } catch {
      return null
    }
    if (redirectUrl && (identity = parseWorkdayJobUrl(redirectUrl)),
      identity?.origin !== url.origin || identity?.site !== sitePath) return null
  }
  return identity ? JSON.stringify([identity.origin, identity.site, identity.posting]) : null
}
function readJrIdParam(url) {
  let jrIdValues = url.searchParams.getAll(TI_ID_PARAM);
  if (1 !== jrIdValues.length) return null;
  let jrId = jrIdValues[0].trim();
  return jrId || null
}
function resolveWorkdayJobId(input) {
  let url;
  try {
    url = input instanceof URL ? input : new URL(input)
  } catch {
    return null
  }
  if (!isWorkdayCareerHost(url.hostname) || url.searchParams.getAll(TI_ID_PARAM).length > 1) return null;
  let jrId = readJrIdParam(url);
  if (jrId) return jrId;
  let redirectUrl = getSameOriginRedirectUrl(url);
  return redirectUrl ? readJrIdParam(redirectUrl) : null
}
