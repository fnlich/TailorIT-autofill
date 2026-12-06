var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isByteDanceTikTokAccountUrl(rawUrl, site) {
  try {
    let url = new URL(rawUrl);
    if ("https:" !== url.protocol || url.username || url.password) return false;
    if ("bytedance" !== site
      && ["lifeattiktok.com", "www.lifeattiktok.com", "careers.tiktok.com", "www.careers.tiktok.com"].includes(url.hostname))
      return /^\/(?:login|create-account)\/?$/.test(url.pathname);
    return "tiktok" !== site && "jobs.bytedance.com" === url.hostname && /^\/en\/login\/?$/.test(url.pathname)
  } catch {
    return false
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isByteDanceTikTokAccountUrl",
    () => isByteDanceTikTokAccountUrl
  )
