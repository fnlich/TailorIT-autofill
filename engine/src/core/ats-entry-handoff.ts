import { ATS_ENTRY_TTL_MS, TIKTOK_HOSTS } from "../constants/core";
export { ATS_ENTRY_TTL_MS };
export function atsEntryIdentity(url) {
  try {
    let site;
    let pathMatch;
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password) return null;
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (jrIds.length > 1 || jrIds.length && (!jrIds[0] || jrIds[0].trim() !== jrIds[0])) return null;
    if (parsedUrl.hostname === "joinbytedance.com") {
      site = "bytedance";
      return (pathMatch = parsedUrl.pathname.match(/^\/search\/(\d+)\/?$/)) ? {
        site,
        kind: "detail",
        id: pathMatch[1],
        url: parsedUrl
      } : null;
    }
    if (parsedUrl.hostname === "jobs.bytedance.com") {
      site = "bytedance";
      if (pathMatch = parsedUrl.pathname.match(/^\/en\/position\/(\d+)\/detail\/?$/)) return {
        site,
        kind: "detail",
        id: pathMatch[1],
        url: parsedUrl
      };
      return (pathMatch = parsedUrl.pathname.match(/^\/en\/resume\/(\d+)\/apply\/?$/)) ? {
        site,
        kind: "form",
        id: pathMatch[1],
        url: parsedUrl
      } : null;
    }
    if (["lifeattiktok.com", "www.lifeattiktok.com", "careers.tiktok.com", "careers.tiktokusds.com"].includes(parsedUrl.hostname)) {
      site = "tiktok";
      if (pathMatch = parsedUrl.pathname.match(/^\/(?:search\/(\d+)|(?:usds\/)?position\/(\d+)\/detail)\/?$/)) return {
        site,
        kind: "detail",
        id: pathMatch[1] || pathMatch[2],
        url: parsedUrl
      };
      return (pathMatch = parsedUrl.pathname.match(/^\/(?:usds\/)?resume\/(\d+)\/apply\/?$/)) ? {
        site,
        kind: "form",
        id: pathMatch[1],
        url: parsedUrl
      } : null;
    }
    return null;
  } catch {
    return null;
  }
}
export function resolveAtsEntryDestination(site, sourceUrl, destinationUrl) {
  const sourceEntry = atsEntryIdentity(sourceUrl);
  const destinationEntry = atsEntryIdentity(destinationUrl);
  if (!sourceEntry || !destinationEntry || sourceEntry.site !== site || destinationEntry.site !== site || sourceEntry.kind !== "detail" || destinationEntry.kind !== "form" || sourceEntry.id !== destinationEntry.id || site === "tiktok" && sourceEntry.url.hostname === "careers.tiktokusds.com" != (destinationEntry.url.hostname === "careers.tiktokusds.com")) return null;
  const sourceJrId = sourceEntry.url.searchParams.get("ti_id");
  const destinationJrId = destinationEntry.url.searchParams.get("ti_id");
  return sourceJrId && destinationJrId && sourceJrId !== destinationJrId ? null : (sourceJrId && destinationEntry.url.searchParams.set("ti_id", sourceJrId), destinationEntry.url.href);
}
export function matchesAtsEntryDestination(pendingHandoff, url) {
  const expectedEntry = atsEntryIdentity(pendingHandoff.destinationUrl);
  const actualEntry = atsEntryIdentity(url);
  const isSameOrigin = expectedEntry && actualEntry && (actualEntry.url.origin === expectedEntry.url.origin || pendingHandoff.site === "tiktok" && TIKTOK_HOSTS.has(actualEntry.url.hostname) && TIKTOK_HOSTS.has(expectedEntry.url.hostname));
  if (!expectedEntry || !actualEntry || actualEntry.kind !== "form" || actualEntry.site !== pendingHandoff.site || actualEntry.id !== expectedEntry.id || !isSameOrigin || actualEntry.url.pathname.replace(/\/$/, "") !== expectedEntry.url.pathname.replace(/\/$/, "")) return false;
  const jrId = actualEntry.url.searchParams.get("ti_id");
  return !jrId || jrId === expectedEntry.url.searchParams.get("ti_id");
}
