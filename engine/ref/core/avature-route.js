var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isWayfairAvatureApplicationUrl(url) {
  if ("https:" !== url.protocol
    || "wayfair.avature.net" !== url.hostname
    || url.username
    || url.password
    || url.port
    || !/^\/careers(?:\/Application)?\/?$/.test(url.pathname))
    return false;
  let folderIds = url.searchParams.getAll("folderId");
  return 1 === folderIds.length && /^\d+$/.test(folderIds[0])
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isWayfairAvatureApplicationUrl",
    () => isWayfairAvatureApplicationUrl
  )
