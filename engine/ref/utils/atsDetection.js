var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getInventoryMatchSourceByUrl",
    () => getInventoryMatchSourceByUrl
  ),
  parcelHelpers.export(
    exports,
    "shouldRequestInventoryMatchByUrl",
    () => shouldRequestInventoryMatchByUrl
  );
var _greenhouseCustom = require("../core/greenhouse-custom"),
  _identity = require("./inventory-match/identity");
function isHostOrSubdomain(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`)
}
function getInventoryMatchSourceByUrl(url) {
  let inventoryResolution = (0, _identity.resolveInventoryUrl)(url);
  return inventoryResolution.managed ? inventoryResolution.identity?.source ?? null : detectSourceFromUrl(url)
}
function detectSourceFromUrl(url) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url)
  } catch {
    return null
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;
  let{ hostname: hostname, pathname: pathname, searchParams: searchParams } = parsedUrl;
  if ((0, _greenhouseCustom.resolveGreenhouseCustomSource)(url)
    || isHostOrSubdomain(hostname, "greenhouse.io")
    || searchParams.has("gh_jid")
    || searchParams.has("gh_src"))
    return "greenhouse";
  if (isHostOrSubdomain(hostname, "lever.co")) return "lever";
  if (isHostOrSubdomain(hostname, "ashbyhq.com") || searchParams.has("ashby_jid")) return "ashby";
  if (isHostOrSubdomain(hostname, "myworkdayjobs.com")
    || isHostOrSubdomain(hostname, "myworkdayjobs-impl.com")
    || isHostOrSubdomain(hostname, "myworkdaysite.com")
    || isHostOrSubdomain(hostname, "myworkday.com"))
    return "workday";
  if (isHostOrSubdomain(hostname, "metacareers.com") && /^\/profile\/create_application\/[^/]+/.test(pathname))
    return "metacareers";
  if (isHostOrSubdomain(hostname, "amazon.jobs") && /\/jobs\/[\w-]+/.test(pathname)) return "amazon";
  if (isHostOrSubdomain(hostname, "careers.adobe.com")
    && (searchParams.has("jobSeqNo") || /\/job\/[\w-]+/.test(pathname))) return "adobe";
  if (isHostOrSubdomain(hostname, "jobs.jobvite.com") && /\/job\/[\w-]+/.test(pathname)) return "jobvite";
  if (isHostOrSubdomain(hostname, "jobs.gohire.io") && /^\/[^/]+\/(?:[\w-]+-\d+|\d+)\/?$/.test(pathname)) return "gohire";
  if (isHostOrSubdomain(hostname, "icims.com") && /^\/jobs\/\d+\//.test(pathname)) return "icims";
  if (isHostOrSubdomain(hostname, "tesla.com")
    && (isHostOrSubdomain(hostname, "jobs.tesla.com") && pathname.length > 1 || /\/job\/[\w-]+/.test(pathname)))
    return "tesla";
  if (isHostOrSubdomain(hostname, "jobs.gem.com") && /^\/[\w-]+\/[\w-]+/.test(pathname)) return "gem";
  if (isHostOrSubdomain(hostname, "eightfold.ai")) {
    let pid = searchParams.get("pid");
    if (pid && pid.length > 0 || /\/careers\/job\/[\w-]+/.test(pathname) || /[?&]pid=[\w-]+/.test(parsedUrl.hash))
      return "eightfold"
  }
  return isHostOrSubdomain(hostname, "apply.workable.com") && /^\/[\w-]+\/j\/[\w-]+/.test(pathname)
    ? "workable"
    : isHostOrSubdomain(hostname, "bamboohr.com") && /\/careers\/[\w-]*\d/.test(pathname)
      ? "bamboohr"
      : isHostOrSubdomain(hostname, "uber.com") && /\/careers\/.*\d{5,}/.test(pathname)
        ? "uber"
        : isHostOrSubdomain(hostname, "google.com")
          && /^\/about\/careers/.test(pathname)
          && (/\d{6,}/.test(pathname) || /jid=\d{4,}/.test(parsedUrl.hash))
          ? "google"
          : null
}
function shouldRequestInventoryMatchByUrl(url) {
  return null !== getInventoryMatchSourceByUrl(url)
}
