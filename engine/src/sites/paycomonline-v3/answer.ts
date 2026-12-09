export function normalizePaycomAnswer(answer) {
  if (answer) {
    if (answer.workExperience && Array.isArray(answer.workExperience)) answer.workExperience = answer.workExperience.map(experience => {
      const normalizedExperience = {
        ...experience
      };
      if ("Start" in normalizedExperience) delete normalizedExperience.Start;
      if ("End" in normalizedExperience) delete normalizedExperience.End;
      let isCurrentText = "";
      if ("isCurrent" in normalizedExperience) {
        const isCurrent = normalizedExperience.isCurrent;
        if (isCurrent === true || isCurrent === "true") isCurrentText = "Yes";else if (isCurrent === false || isCurrent === "false") isCurrentText = "No";
        normalizedExperience.isCurrent = isCurrentText;
      }
      const currentEmployer = normalizedExperience["Current Employer"];
      const hasCurrentEmployer = currentEmployer != null && (typeof currentEmployer !== "string" || currentEmployer.trim() !== "") && (!Array.isArray(currentEmployer) || currentEmployer.length > 0);
      if (hasCurrentEmployer) {
        if (currentEmployer === 1 || currentEmployer === "1" || currentEmployer === true) normalizedExperience["Current Employer"] = "Yes";else if (currentEmployer === 0 || currentEmployer === "0" || currentEmployer === false) normalizedExperience["Current Employer"] = "No";
      } else if (isCurrentText) normalizedExperience["Current Employer"] = isCurrentText;
      if ("State / Territory" in normalizedExperience) {
        const stateValue = normalizedExperience["State / Territory"];
        if (typeof stateValue === "string" && /^\d+$/.test(stateValue)) normalizedExperience["State / Territory"] = (parseInt(stateValue, 10) + 1).toString();
      }
      return normalizedExperience;
    });
    if (answer.education && Array.isArray(answer.education)) answer.education = answer.education.map(education => {
      const normalizedEducation = {
        ...education
      };
      const institutionKey = "Institution Type" in normalizedEducation ? "Institution Type" : "Institution Information";
      if (institutionKey in normalizedEducation) {
        const institutionValue = normalizedEducation[institutionKey];
        if (typeof institutionValue === "string" && /^\d+$/.test(institutionValue)) normalizedEducation[institutionKey] = (parseInt(institutionValue, 10) + 1).toString();
      }
      if ("Graduated" in normalizedEducation) {
        const graduated = normalizedEducation.Graduated;
        if (graduated === 1 || graduated === "1" || graduated === true || graduated === "true") normalizedEducation.Graduated = "Yes";else if (graduated === 0 || graduated === "0" || graduated === 2 || graduated === "2" || graduated === false || graduated === "false") normalizedEducation.Graduated = "No";
      }
      if ("Degree" in normalizedEducation) {
        const degree = normalizedEducation.Degree;
        if (typeof degree === "string") {
          const degreeLower = degree.toLowerCase();
          if (degreeLower.includes("master")) normalizedEducation.Degree = "Masters";else if (degreeLower.includes("bachelor")) normalizedEducation.Degree = "Bachelors";else if (degreeLower.includes("associate")) normalizedEducation.Degree = "Associates";else if (degreeLower.includes("doctor")) normalizedEducation.Degree = "Doctorate";else if (degreeLower.includes("high school")) normalizedEducation.Degree = "High School Diploma";else if (degreeLower.includes("ged")) normalizedEducation.Degree = "GED";
        }
      }
      return normalizedEducation;
    });
  }
  return answer;
}
