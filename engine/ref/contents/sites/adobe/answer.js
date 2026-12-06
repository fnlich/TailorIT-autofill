var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function formatAnswer(answer) {
  if (answer.regular) {
    for (let key in answer.regular)
      if (key.toLowerCase().includes("phone number") && answer.regular[key]) {
        let phoneValue = answer.regular[key],
          digits = String(phoneValue).replace(/\D/g, "");
        String(phoneValue).trim().startsWith("+1") && 11 === digits.length && (digits = digits.substring(1)),
          10 === digits.length
            ? answer.regular[key] = `${digits.substring(0, 3)}-${digits.substring(3, 6)}-${digits.substring(6)}`
            : answer.regular[key] = phoneValue
      }
  }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience) {
      if (experience?.From) {
        let fromValue = Array.isArray(experience.From) ? experience.From[0] : experience.From,
          fromYearMatch = fromValue?.match(/^(\d{4})[-/]/);
        if (fromYearMatch) experience.From = fromYearMatch[1];
        else {
          let fromAnyYearMatch = fromValue?.match(/(\d{4})/);
          fromAnyYearMatch ? experience.From = fromAnyYearMatch[1] : experience.From = fromValue
        }
      } else if (experience?.Start) {
        let startValue = Array.isArray(experience.Start) ? experience.Start[0] : experience.Start,
          startYearMatch = startValue?.match(/^(\d{4})[-/]/);
        if (startYearMatch) experience.From = startYearMatch[1];
        else {
          let startAnyYearMatch = startValue?.match(/(\d{4})/);
          startAnyYearMatch ? experience.From = startAnyYearMatch[1] : experience.From = startValue
        }
      }
      if (experience?.To) {
        let toValue = Array.isArray(experience.To) ? experience.To[0] : experience.To;
        if (toValue) {
          let toYearMatch = toValue.match(/^(\d{4})[-/]/);
          if (toYearMatch) experience["To (Actual or Expected)"] = toYearMatch[1];
          else {
            let toAnyYearMatch = toValue.match(/(\d{4})/);
            toAnyYearMatch
              ? experience["To (Actual or Expected)"] = toAnyYearMatch[1]
              : experience["To (Actual or Expected)"] = toValue
          }
        }
      } else if (experience?.["To (Actual or Expected)"]) {
        let expectedToValue = Array.isArray(experience["To (Actual or Expected)"])
          ? experience["To (Actual or Expected)"][0]
          : experience["To (Actual or Expected)"];
        if (expectedToValue) {
          let expectedToYearMatch = expectedToValue.match(/^(\d{4})[-/]/);
          if (expectedToYearMatch) experience["To (Actual or Expected)"] = expectedToYearMatch[1];
          else {
            let expectedToAnyYearMatch = expectedToValue.match(/(\d{4})/);
            expectedToAnyYearMatch
              ? experience["To (Actual or Expected)"] = expectedToAnyYearMatch[1]
              : experience["To (Actual or Expected)"] = expectedToValue
          }
        }
      } else if (experience?.End) {
        let endValue = experience.End;
        if (endValue) {
          let endYearMatch = endValue.match(/^(\d{4})[-/]/);
          if (endYearMatch) experience["To (Actual or Expected)"] = endYearMatch[1];
          else {
            let endAnyYearMatch = endValue.match(/(\d{4})/);
            endAnyYearMatch
              ? experience["To (Actual or Expected)"] = endAnyYearMatch[1]
              : experience["To (Actual or Expected)"] = endValue
          }
        }
      }
      if (experience?.["I currently work here"]) {
        let currentlyWorkHere = experience["I currently work here"];
        experience["I currently work here"] = Array.isArray(currentlyWorkHere) && currentlyWorkHere.length > 0
          ? currentlyWorkHere
          : experience?.isCurrent === true ? ["I currently work here"] : []
      } else
        experience?.isCurrent === true && (experience["I currently work here"] = ["I currently work here"]);
      experience?.["Role description"]
        ? experience["Job Description"] = experience["Role description"]
        : experience?.jobDescriptions
          ? experience["Job Description"] = experience.jobDescriptions
          : experience?.["Job Descriptions"] && (experience["Job Description"] = experience["Job Descriptions"])
    }
  if (answer.education && answer.education.length > 0)
    for (let educationItem of answer.education) {
      if (educationItem?.["School or University"]) {
        let school = Array.isArray(educationItem["School or University"])
          ? educationItem["School or University"][0]
          : educationItem["School or University"];
        educationItem["School or University"] = school
      } else
        educationItem?.School && (educationItem["School or University"] = educationItem.School);
      if (educationItem?.Degree && !Array.isArray(educationItem.Degree) && (educationItem.Degree = [educationItem.Degree]),
        educationItem?.["Field of Study"]) {
        let fieldOfStudy = Array.isArray(educationItem["Field of Study"])
          ? educationItem["Field of Study"][0]
          : educationItem["Field of Study"];
        educationItem["Field of Study"] = fieldOfStudy
      } else if (educationItem?.["Field of study"]) {
        let fieldOfStudyValue = Array.isArray(educationItem["Field of study"])
          ? educationItem["Field of study"][0]
          : educationItem["Field of study"];
        educationItem["Field of Study"] = fieldOfStudyValue
      } else educationItem?.Study && (educationItem["Field of Study"] = educationItem.Study);
      if (educationItem?.From) {
        let educationFromValue = Array.isArray(educationItem.From) ? educationItem.From[0] : educationItem.From,
          educationFromYearMatch = educationFromValue?.match(/^(\d{4})[-/]/);
        if (educationFromYearMatch) educationItem.From = educationFromYearMatch[1];
        else {
          let educationFromAnyYearMatch = educationFromValue?.match(/(\d{4})/);
          educationFromAnyYearMatch
            ? educationItem.From = educationFromAnyYearMatch[1]
            : educationItem.From = educationFromValue
        }
      } else if (educationItem?.Start) {
        let educationStartValue = Array.isArray(educationItem.Start) ? educationItem.Start[0] : educationItem.Start,
          educationStartYearMatch = educationStartValue?.match(/^(\d{4})[-/]/);
        if (educationStartYearMatch) educationItem.From = educationStartYearMatch[1];
        else {
          let educationStartAnyYearMatch = educationStartValue?.match(/(\d{4})/);
          educationStartAnyYearMatch
            ? educationItem.From = educationStartAnyYearMatch[1]
            : educationItem.From = educationStartValue
        }
      }
      if (educationItem?.["To (Actual or Expected)"]) {
        let educationToValue = Array.isArray(educationItem["To (Actual or Expected)"])
          ? educationItem["To (Actual or Expected)"][0]
          : educationItem["To (Actual or Expected)"];
        if (educationToValue) {
          let educationToYearMatch = educationToValue.match(/^(\d{4})[-/]/);
          if (educationToYearMatch) educationItem["To (Actual or Expected)"] = educationToYearMatch[1];
          else {
            let educationToAnyYearMatch = educationToValue.match(/(\d{4})/);
            educationToAnyYearMatch
              ? educationItem["To (Actual or Expected)"] = educationToAnyYearMatch[1]
              : educationItem["To (Actual or Expected)"] = educationToValue
          }
        }
      } else if (educationItem?.End) {
        let educationEndValue = educationItem.End;
        if (educationEndValue) {
          let educationEndYearMatch = educationEndValue.match(/^(\d{4})[-/]/);
          if (educationEndYearMatch) educationItem["To (Actual or Expected)"] = educationEndYearMatch[1];
          else {
            let educationEndAnyYearMatch = educationEndValue.match(/(\d{4})/);
            educationEndAnyYearMatch
              ? educationItem["To (Actual or Expected)"] = educationEndAnyYearMatch[1]
              : educationItem["To (Actual or Expected)"] = educationEndValue
          }
        }
      }
    }
  return answer
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer)
