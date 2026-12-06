var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getJacobsSuccessUrlJobId(url) {
  try {
    let parsedUrl = new URL(url),
      jobIds = parsedUrl.searchParams.getAll("jobId"),
      jrIds = parsedUrl.searchParams.getAll("ti_id");
    if ("https://careers.jacobs.com" !== parsedUrl.origin
      || parsedUrl.username
      || parsedUrl.password
      || "/en_US/careers/Success" !== parsedUrl.pathname
      || 1 !== jobIds.length
      || !/^[1-9]\d*$/.test(jobIds[0])
      || 1 !== jrIds.length
      || !/^[a-f0-9]{24}$/.test(jrIds[0]))
      return null;
    return jrIds[0]
  } catch {
    return null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getJacobsSuccessUrlJobId", () => getJacobsSuccessUrlJobId)
