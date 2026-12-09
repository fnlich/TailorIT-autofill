export function isIcimsBrandedJobPath(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && /\/jobs\/\d+\/?$/.test(parsedUrl.pathname);
  } catch {
    return false;
  }
}
export function parseIcimsBrandedJobScript(scriptText, pageUrl) {
  if (!isIcimsBrandedJobPath(pageUrl) || scriptText.length > 4000000) return null;
  const configMatch = scriptText.trim().match(/^window\.jobDescriptionConfig\s*=\s*(\{[\s\S]*\})\s*;?$/);
  if (!configMatch) return null;
  try {
    const job = JSON.parse(configMatch[1])?.job;
    const parsedPageUrl = new URL(pageUrl);
    const jobId = parsedPageUrl.pathname.match(/\/jobs\/(\d+)\/?$/)[1];
    if (job?.ats_code !== "icims" || String(job.slug) !== jobId || !job.meta_data?.icims || typeof job.meta_data.icims !== "object" || Array.isArray(job.meta_data.icims) || typeof job.apply_url !== "string") return null;
    const applyUrl = new URL(job.apply_url);
    if (applyUrl.protocol !== "https:" || !(applyUrl.hostname === "icims.com" || applyUrl.hostname.endsWith(".icims.com")) || applyUrl.username || applyUrl.password || applyUrl.port || applyUrl.hash || !RegExp(`^/jobs/${jobId}/login/?$`).test(applyUrl.pathname)) return null;
    return {
      jobId,
      applyUrl: applyUrl.href
    };
  } catch {
    return null;
  }
}
const scriptParseCache = new WeakMap();
export function readIcimsBrandedJob(targetDocument, pageUrl = targetDocument.location?.href) {
  if (!isIcimsBrandedJobPath(pageUrl) || !targetDocument.querySelectorAll) return null;
  if (targetDocument.location?.href) {
    const documentUrl = new URL(targetDocument.location.href);
    const parsedPageUrl = new URL(pageUrl);
    if (documentUrl.origin !== parsedPageUrl.origin || documentUrl.pathname !== parsedPageUrl.pathname) return null;
  }
  let brandedJob = null;
  for (const script of targetDocument.querySelectorAll("script:not([src])")) {
    const scriptText = script.textContent || "";
    let cacheEntry = scriptParseCache.get(script);
    if (!(cacheEntry && cacheEntry.text === scriptText && cacheEntry.href === pageUrl)) {
      cacheEntry = {
        text: scriptText,
        href: pageUrl,
        job: parseIcimsBrandedJobScript(scriptText, pageUrl)
      };
      scriptParseCache.set(script, cacheEntry);
    }
    if (cacheEntry.job) {
      if (brandedJob && brandedJob.applyUrl !== cacheEntry.job.applyUrl) return null;
      brandedJob = cacheEntry.job;
    }
  }
  return brandedJob;
}
