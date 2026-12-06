var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isIcimsBrandedJobPath(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol && /\/jobs\/\d+\/?$/.test(parsedUrl.pathname)
  } catch {
    return false
  }
}
function parseIcimsBrandedJobScript(scriptText, pageUrl) {
  if (!isIcimsBrandedJobPath(pageUrl) || scriptText.length > 4e6) return null;
  let configMatch = scriptText.trim().match(/^window\.jobDescriptionConfig\s*=\s*(\{[\s\S]*\})\s*;?$/);
  if (!configMatch) return null;
  try {
    let job = JSON.parse(configMatch[1])?.job,
      parsedPageUrl = new URL(pageUrl),
      jobId = parsedPageUrl.pathname.match(/\/jobs\/(\d+)\/?$/)[1];
    if (job?.ats_code !== "icims"
      || String(job.slug) !== jobId
      || !job.meta_data?.icims
      || "object" != typeof job.meta_data.icims
      || Array.isArray(job.meta_data.icims)
      || "string" != typeof job.apply_url)
      return null;
    let applyUrl = new URL(job.apply_url);
    if ("https:" !== applyUrl.protocol
      || !("icims.com" === applyUrl.hostname || applyUrl.hostname.endsWith(".icims.com"))
      || applyUrl.username
      || applyUrl.password
      || applyUrl.port
      || applyUrl.hash
      || !RegExp(`^/jobs/${jobId}/login/?$`).test(applyUrl.pathname))
      return null;
    return { jobId: jobId, applyUrl: applyUrl.href }
  } catch {
    return null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isIcimsBrandedJobPath", () => isIcimsBrandedJobPath),
  parcelHelpers.export(exports, "parseIcimsBrandedJobScript", () => parseIcimsBrandedJobScript),
  parcelHelpers.export(exports, "readIcimsBrandedJob", () => readIcimsBrandedJob);
let scriptParseCache = new WeakMap;
function readIcimsBrandedJob(targetDocument, pageUrl = targetDocument.location?.href) {
  if (!isIcimsBrandedJobPath(pageUrl) || !targetDocument.querySelectorAll) return null;
  if (targetDocument.location?.href) {
    let documentUrl = new URL(targetDocument.location.href),
      parsedPageUrl = new URL(pageUrl);
    if (documentUrl.origin !== parsedPageUrl.origin || documentUrl.pathname !== parsedPageUrl.pathname) return null
  }
  let brandedJob = null;
  for (let script of targetDocument.querySelectorAll("script:not([src])")) {
    let scriptText = script.textContent || "",
      cacheEntry = scriptParseCache.get(script);
    if (cacheEntry && cacheEntry.text === scriptText && cacheEntry.href === pageUrl
      || (cacheEntry = {
        text: scriptText,
        href: pageUrl,
        job: parseIcimsBrandedJobScript(scriptText, pageUrl)
      },
        scriptParseCache.set(script, cacheEntry)),
      cacheEntry.job) {
      if (brandedJob && brandedJob.applyUrl !== cacheEntry.job.applyUrl) return null;
      brandedJob = cacheEntry.job
    }
  }
  return brandedJob
}
