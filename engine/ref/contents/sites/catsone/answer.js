var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _socialMedia = require("./social-media"),
  _callTime = require("./call-time");
let STATE_LABELS = new Set(["state", "state province"]),
  COUNTRY_LABELS = new Set(["country", "country region", "country territory", "country of residence", "residence country"]);
function normalizeLabel(label) {
  return label.toLowerCase().replace(/[^a-z]+/g, " ").trim()
}
function toTrimmedOrNull(value) {
  let trimmed = value?.trim();
  return trimmed || null
}
function formatAnswer(answer, autofillInfo) {
  let socialMedia = (0, _socialMedia.getCatsoneProfileSocialMedia)(autofillInfo),
    state = toTrimmedOrNull(answer.state),
    country = toTrimmedOrNull(answer.country);
  return answer.regular
    && Object.keys(answer.regular)
      .forEach(label => {
        let normalizedLabel = normalizeLabel(label);
        (0, _socialMedia.isCatsoneSocialMediaLabel)(label)
          && undefined !== autofillInfo
          && (answer.regular[label] = socialMedia ?? ""),
          (0, _callTime.isCatsoneCallTimeLabel)(label)
            && (0, _callTime.isCatsonePhoneNumberAnswer)(answer.regular[label])
            && (answer.regular[label] = ""),
          state && STATE_LABELS.has(normalizedLabel) && (answer.regular[label] = state),
          country && COUNTRY_LABELS.has(normalizedLabel) && (answer.regular[label] = country)
      }),
    answer
}
