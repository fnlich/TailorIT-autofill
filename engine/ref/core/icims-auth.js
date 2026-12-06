var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getIcimsAuthPageMode(url) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol || "login.icims.com" !== parsedUrl.host || parsedUrl.username || parsedUrl.password) return null;
    return parsedUrl.pathname.match(/^\/u\/login\/(identifier|password)\/?$/)?.[1] ?? null
  } catch {
    return null
  }
}
function icimsApplicationIdentity(url) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname)
      || "login.icims.com" === parsedUrl.hostname)
      return null;
    let pathMatch = parsedUrl.pathname.match(/^\/jobs\/(\d+)\/(?:[^/]+\/)?(job|login|candidate|profile|questions|question|form|eeo|apply)\/?$/i);
    return pathMatch ? {
      origin: parsedUrl.origin,
      jobId: pathMatch[1],
      step: pathMatch[2].toLowerCase()
    } : null
  } catch {
    return null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getIcimsAuthPageMode", () => getIcimsAuthPageMode),
  parcelHelpers.export(exports, "icimsApplicationIdentity", () => icimsApplicationIdentity)
