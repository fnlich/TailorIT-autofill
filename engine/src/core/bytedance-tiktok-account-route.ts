export function isByteDanceTikTokAccountUrl(rawUrl, site) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    if (site !== "bytedance" && ["lifeattiktok.com", "www.lifeattiktok.com", "careers.tiktok.com", "www.careers.tiktok.com"].includes(url.hostname)) return /^\/(?:login|create-account)\/?$/.test(url.pathname);
    return site !== "tiktok" && url.hostname === "jobs.bytedance.com" && /^\/en\/login\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}
