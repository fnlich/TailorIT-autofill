export function getIcimsAuthPageMode(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.host !== "login.icims.com" || parsedUrl.username || parsedUrl.password) return null;
    return parsedUrl.pathname.match(/^\/u\/login\/(identifier|password)\/?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}
export function icimsApplicationIdentity(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname) || parsedUrl.hostname === "login.icims.com") return null;
    const pathMatch = parsedUrl.pathname.match(/^\/jobs\/(\d+)\/(?:[^/]+\/)?(job|login|candidate|profile|questions|question|form|eeo|apply)\/?$/i);
    return pathMatch ? {
      origin: parsedUrl.origin,
      jobId: pathMatch[1],
      step: pathMatch[2].toLowerCase()
    } : null;
  } catch {
    return null;
  }
}
