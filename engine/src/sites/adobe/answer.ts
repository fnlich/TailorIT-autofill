export function formatAnswer(answer) {
  if (answer.regular) {
    for (const key in answer.regular) if (key.toLowerCase().includes("phone number") && answer.regular[key]) {
      const phoneValue = answer.regular[key];
      let digits = String(phoneValue).replace(/\D/g, "");
      if (String(phoneValue).trim().startsWith("+1") && digits.length === 11) digits = digits.substring(1);
      if (digits.length === 10) answer.regular[key] = `${digits.substring(0, 3)}-${digits.substring(3, 6)}-${digits.substring(6)}`;else answer.regular[key] = phoneValue;
    }
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    if (experience?.From) {
      const fromValue = Array.isArray(experience.From) ? experience.From[0] : experience.From;
      const fromYearMatch = fromValue?.match(/^(\d{4})[-/]/);
      if (fromYearMatch) experience.From = fromYearMatch[1];else {
        const fromAnyYearMatch = fromValue?.match(/(\d{4})/);
        if (fromAnyYearMatch) experience.From = fromAnyYearMatch[1];else experience.From = fromValue;
      }
    } else if (experience?.Start) {
      const startValue = Array.isArray(experience.Start) ? experience.Start[0] : experience.Start;
      const startYearMatch = startValue?.match(/^(\d{4})[-/]/);
      if (startYearMatch) experience.From = startYearMatch[1];else {
        const startAnyYearMatch = startValue?.match(/(\d{4})/);
        if (startAnyYearMatch) experience.From = startAnyYearMatch[1];else experience.From = startValue;
      }
    }
    if (experience?.To) {
      const toValue = Array.isArray(experience.To) ? experience.To[0] : experience.To;
      if (toValue) {
        const toYearMatch = toValue.match(/^(\d{4})[-/]/);
        if (toYearMatch) experience["To (Actual or Expected)"] = toYearMatch[1];else {
          const toAnyYearMatch = toValue.match(/(\d{4})/);
          if (toAnyYearMatch) experience["To (Actual or Expected)"] = toAnyYearMatch[1];else experience["To (Actual or Expected)"] = toValue;
        }
      }
    } else if (experience?.["To (Actual or Expected)"]) {
      const expectedToValue = Array.isArray(experience["To (Actual or Expected)"]) ? experience["To (Actual or Expected)"][0] : experience["To (Actual or Expected)"];
      if (expectedToValue) {
        const expectedToYearMatch = expectedToValue.match(/^(\d{4})[-/]/);
        if (expectedToYearMatch) experience["To (Actual or Expected)"] = expectedToYearMatch[1];else {
          const expectedToAnyYearMatch = expectedToValue.match(/(\d{4})/);
          if (expectedToAnyYearMatch) experience["To (Actual or Expected)"] = expectedToAnyYearMatch[1];else experience["To (Actual or Expected)"] = expectedToValue;
        }
      }
    } else if (experience?.End) {
      const endValue = experience.End;
      if (endValue) {
        const endYearMatch = endValue.match(/^(\d{4})[-/]/);
        if (endYearMatch) experience["To (Actual or Expected)"] = endYearMatch[1];else {
          const endAnyYearMatch = endValue.match(/(\d{4})/);
          if (endAnyYearMatch) experience["To (Actual or Expected)"] = endAnyYearMatch[1];else experience["To (Actual or Expected)"] = endValue;
        }
      }
    }
    if (experience?.["I currently work here"]) {
      const currentlyWorkHere = experience["I currently work here"];
      experience["I currently work here"] = Array.isArray(currentlyWorkHere) && currentlyWorkHere.length > 0 ? currentlyWorkHere : experience?.isCurrent === true ? ["I currently work here"] : [];
    } else if (experience?.isCurrent === true) experience["I currently work here"] = ["I currently work here"];
    if (experience?.["Role description"]) experience["Job Description"] = experience["Role description"];else if (experience?.jobDescriptions) experience["Job Description"] = experience.jobDescriptions;else if (experience?.["Job Descriptions"]) experience["Job Description"] = experience["Job Descriptions"];
  }
  if (answer.education && answer.education.length > 0) for (const educationItem of answer.education) {
    if (educationItem?.["School or University"]) {
      const school = Array.isArray(educationItem["School or University"]) ? educationItem["School or University"][0] : educationItem["School or University"];
      educationItem["School or University"] = school;
    } else if (educationItem?.School) educationItem["School or University"] = educationItem.School;
    if (educationItem?.Degree && !Array.isArray(educationItem.Degree)) educationItem.Degree = [educationItem.Degree];
    if (educationItem?.["Field of Study"]) {
      const fieldOfStudy = Array.isArray(educationItem["Field of Study"]) ? educationItem["Field of Study"][0] : educationItem["Field of Study"];
      educationItem["Field of Study"] = fieldOfStudy;
    } else if (educationItem?.["Field of study"]) {
      const fieldOfStudyValue = Array.isArray(educationItem["Field of study"]) ? educationItem["Field of study"][0] : educationItem["Field of study"];
      educationItem["Field of Study"] = fieldOfStudyValue;
    } else if (educationItem?.Study) educationItem["Field of Study"] = educationItem.Study;
    if (educationItem?.From) {
      const educationFromValue = Array.isArray(educationItem.From) ? educationItem.From[0] : educationItem.From;
      const educationFromYearMatch = educationFromValue?.match(/^(\d{4})[-/]/);
      if (educationFromYearMatch) educationItem.From = educationFromYearMatch[1];else {
        const educationFromAnyYearMatch = educationFromValue?.match(/(\d{4})/);
        if (educationFromAnyYearMatch) educationItem.From = educationFromAnyYearMatch[1];else educationItem.From = educationFromValue;
      }
    } else if (educationItem?.Start) {
      const educationStartValue = Array.isArray(educationItem.Start) ? educationItem.Start[0] : educationItem.Start;
      const educationStartYearMatch = educationStartValue?.match(/^(\d{4})[-/]/);
      if (educationStartYearMatch) educationItem.From = educationStartYearMatch[1];else {
        const educationStartAnyYearMatch = educationStartValue?.match(/(\d{4})/);
        if (educationStartAnyYearMatch) educationItem.From = educationStartAnyYearMatch[1];else educationItem.From = educationStartValue;
      }
    }
    if (educationItem?.["To (Actual or Expected)"]) {
      const educationToValue = Array.isArray(educationItem["To (Actual or Expected)"]) ? educationItem["To (Actual or Expected)"][0] : educationItem["To (Actual or Expected)"];
      if (educationToValue) {
        const educationToYearMatch = educationToValue.match(/^(\d{4})[-/]/);
        if (educationToYearMatch) educationItem["To (Actual or Expected)"] = educationToYearMatch[1];else {
          const educationToAnyYearMatch = educationToValue.match(/(\d{4})/);
          if (educationToAnyYearMatch) educationItem["To (Actual or Expected)"] = educationToAnyYearMatch[1];else educationItem["To (Actual or Expected)"] = educationToValue;
        }
      }
    } else if (educationItem?.End) {
      const educationEndValue = educationItem.End;
      if (educationEndValue) {
        const educationEndYearMatch = educationEndValue.match(/^(\d{4})[-/]/);
        if (educationEndYearMatch) educationItem["To (Actual or Expected)"] = educationEndYearMatch[1];else {
          const educationEndAnyYearMatch = educationEndValue.match(/(\d{4})/);
          if (educationEndAnyYearMatch) educationItem["To (Actual or Expected)"] = educationEndAnyYearMatch[1];else educationItem["To (Actual or Expected)"] = educationEndValue;
        }
      }
    }
  }
  return answer;
}
