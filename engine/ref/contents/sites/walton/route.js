var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isWaltonQuestionnaire(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && "questionnaire.waltonmgt.com" === parsedUrl.hostname
      && !parsedUrl.port
      && !parsedUrl.username
      && !parsedUrl.password
      && "/mobile/questionnaire.php" === parsedUrl.pathname
  } catch {
    return false
  }
}
function surveyIdentity(url) {
  if (!isWaltonQuestionnaire(url)) return null;
  let parsedUrl = new URL(url),
    customerIds = parsedUrl.searchParams.getAll("customer"),
    applicantIds = parsedUrl.searchParams.getAll("applicant");
  return 1 === customerIds.length && 1 === applicantIds.length && customerIds[0] && applicantIds[0]
    ? `${parsedUrl.origin}:${customerIds[0]}:${applicantIds[0]}`
    : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isWaltonQuestionnaire", () => isWaltonQuestionnaire),
  parcelHelpers.export(exports, "surveyIdentity", () => surveyIdentity)
