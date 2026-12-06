var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PAYCOR_HOST", () => PAYCOR_HOST),
  parcelHelpers.export(exports, "PAYCOR_JOB_URL_REGEX", () => PAYCOR_JOB_URL_REGEX),
  parcelHelpers.export(exports, "isPaycorJobUrl", () => isPaycorJobUrl);
let PAYCOR_HOST = "recruitingbypaycor.com",
  PAYCOR_JOB_URL_REGEX = "^/career/(?:JobIntroduction|SubmitResume|SubmitQuestionnaire|SubmitVevraaForm)\\.action\\?(?=(?:[^#]*&)?clientId=[A-Za-z0-9_-]+(?:&|#|$))(?=(?:[^#]*&)?id=[A-Za-z0-9_-]+(?:&|#|$))[^#]*(?:#.*)?$";
function isPaycorJobUrl(url) {
  try {
    let parsedUrl = "string" == typeof url ? new URL(url) : url;
    return "https:" === parsedUrl.protocol
      && parsedUrl.hostname === PAYCOR_HOST
      && !parsedUrl.username
      && !parsedUrl.password
      && !parsedUrl.port
      && /^\/career\/(?:JobIntroduction|SubmitResume|SubmitQuestionnaire|SubmitVevraaForm)\.action$/.test(parsedUrl.pathname)
      && ["clientId", "id"].every(paramName => {
        let paramValues = parsedUrl.searchParams.getAll(paramName);
        return 1 === paramValues.length && /^[A-Za-z0-9_-]+$/.test(paramValues[0])
      })
  } catch {
    return false
  }
}
