export function isWayfairAvatureApplicationUrl(url) {
  if (url.protocol !== "https:" || url.hostname !== "wayfair.avature.net" || url.username || url.password || url.port || !/^\/careers(?:\/Application)?\/?$/.test(url.pathname)) return false;
  const folderIds = url.searchParams.getAll("folderId");
  return folderIds.length === 1 && /^\d+$/.test(folderIds[0]);
}
