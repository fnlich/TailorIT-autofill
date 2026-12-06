var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "addAdpHistoryAnswerAliases", () => addAdpHistoryAnswerAliases);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs);
function addDateRangeAliases(historyEntry) {
  if (historyEntry?.Start) {
    let startDate = (0, _dayjsDefault.default)(historyEntry.Start);
    startDate.isValid()
      && (Object.hasOwn(historyEntry, "Start date") || (historyEntry["Start date"] = startDate.format("MM/YYYY")),
        Object.hasOwn(historyEntry, "From") || (historyEntry.From = historyEntry["Start date"]))
  }
  if (historyEntry?.End) {
    let endDate = (0, _dayjsDefault.default)(historyEntry.End);
    endDate.isValid()
      && (Object.hasOwn(historyEntry, "End date") || (historyEntry["End date"] = endDate.format("MM/YYYY")),
        Object.hasOwn(historyEntry, "To") || (historyEntry.To = historyEntry["End date"]))
  }
}
function addAdpHistoryAnswerAliases(answers) {
  if (answers.workExperience && answers.workExperience.length > 0)
    for (let experience of answers.workExperience)
      addDateRangeAliases(experience),
        experience && "isCurrent" in experience && (experience["I currently work here"] = experience.isCurrent);
  if (answers.education && answers.education.length > 0)
    for (let education of answers.education)
      addDateRangeAliases(education),
        education?.Study && (education["Field of Study"] = education.Study)
}
