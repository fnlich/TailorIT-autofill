import dayjs from "dayjs";
function addDateRangeAliases(historyEntry) {
  if (historyEntry?.Start) {
    const startDate = dayjs(historyEntry.Start);
    if (startDate.isValid()) {
      if (!Object.hasOwn(historyEntry, "Start date")) historyEntry["Start date"] = startDate.format("MM/YYYY");
      if (!Object.hasOwn(historyEntry, "From")) historyEntry.From = historyEntry["Start date"];
    }
  }
  if (historyEntry?.End) {
    const endDate = dayjs(historyEntry.End);
    if (endDate.isValid()) {
      if (!Object.hasOwn(historyEntry, "End date")) historyEntry["End date"] = endDate.format("MM/YYYY");
      if (!Object.hasOwn(historyEntry, "To")) historyEntry.To = historyEntry["End date"];
    }
  }
}
export function addAdpHistoryAnswerAliases(answers) {
  if (answers.workExperience && answers.workExperience.length > 0) for (const experience of answers.workExperience) {
    addDateRangeAliases(experience);
    if (experience && "isCurrent" in experience) experience["I currently work here"] = experience.isCurrent;
  }
  if (answers.education && answers.education.length > 0) for (const education of answers.education) {
    addDateRangeAliases(education);
    if (education?.Study) education["Field of Study"] = education.Study;
  }
}
