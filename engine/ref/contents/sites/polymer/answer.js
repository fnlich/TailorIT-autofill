var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function formatAnswer(answer) {
  if (!answer.regular) return answer;
  let linkedinKeys = Object.keys(answer.regular)
    .filter(key => {
      let normalizedKey = key.trim().replace(/\s*\((?:required|optional)\)\s*$/i, "").replace(/[\s_*:]/g, "").toLowerCase();
      return [
        "linkedin", "linkedinurl", "linkedinprofile", "linkedinprofileurl", "linkedinlink",
        "linkedinprofilelink"
      ].includes(normalizedKey)
    });
  for (let key of linkedinKeys) {
    let value = answer.regular[key];
    if (Array.isArray(value) && (value = value[0]),
      "string" == typeof value && value) {
      let match = value.match(/^(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([^\/\?#]+)(?:[\/\?#].*)?$/i);
      match && match[1] ? answer.regular[key] = match[1] : answer.regular[key] = value
    }
  }
  return Object.keys(answer.regular)
    .forEach(key => {
      let value = answer.regular[key];
      "boolean" == typeof value && (answer.regular[key] = value ? "Yes" : "No")
    }),
    answer
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer)
