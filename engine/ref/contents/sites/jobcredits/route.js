var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "JOBCREDITS_PATH", () => JOBCREDITS_PATH),
  parcelHelpers.export(exports, "isJobCreditsQuestionnaire", () => isJobCreditsQuestionnaire);
let JOBCREDITS_PATH = "^/JobCredits/Questionnaire/[^/]+\\.aspx$";
function isJobCreditsQuestionnaire(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && ["www.jobcredits.com", "jobcredits.com"].includes(parsedUrl.hostname)
      && new RegExp(JOBCREDITS_PATH).test(parsedUrl.pathname)
  } catch {
    return false
  }
}
