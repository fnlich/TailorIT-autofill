var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizePaycomAnswer(answer) {
  return answer
    && (answer.workExperience
      && Array.isArray(answer.workExperience)
      && (answer.workExperience = answer.workExperience.map(experience => {
        let normalizedExperience = { ...experience };
        "Start" in normalizedExperience && delete normalizedExperience.Start,
          "End" in normalizedExperience && delete normalizedExperience.End;
        let isCurrentText = "";
        if ("isCurrent" in normalizedExperience) {
          let isCurrent = normalizedExperience.isCurrent;
          true === isCurrent || "true" === isCurrent
            ? isCurrentText = "Yes"
            : (false === isCurrent || "false" === isCurrent) && (isCurrentText = "No"),
            normalizedExperience.isCurrent = isCurrentText
        }
        let currentEmployer = normalizedExperience["Current Employer"],
          hasCurrentEmployer = null != currentEmployer
            && ("string" != typeof currentEmployer || "" !== currentEmployer.trim())
            && (!Array.isArray(currentEmployer) || currentEmployer.length > 0);
        if (hasCurrentEmployer
          ? 1 === currentEmployer || "1" === currentEmployer || true === currentEmployer
            ? normalizedExperience["Current Employer"] = "Yes"
            : (0 === currentEmployer || "0" === currentEmployer || false === currentEmployer)
              && (normalizedExperience["Current Employer"] = "No")
          : isCurrentText && (normalizedExperience["Current Employer"] = isCurrentText),
          "State / Territory" in normalizedExperience) {
          let stateValue = normalizedExperience["State / Territory"];
          "string" == typeof stateValue
            && /^\d+$/.test(stateValue)
            && (normalizedExperience["State / Territory"] = (parseInt(stateValue, 10) + 1).toString())
        }
        return normalizedExperience
      })),
      answer.education
        && Array.isArray(answer.education)
        && (answer.education = answer.education.map(education => {
          let normalizedEducation = { ...education },
            institutionKey = "Institution Type" in normalizedEducation ? "Institution Type" : "Institution Information";
          if (institutionKey in normalizedEducation) {
            let institutionValue = normalizedEducation[institutionKey];
            "string" == typeof institutionValue
              && /^\d+$/.test(institutionValue)
              && (normalizedEducation[institutionKey] = (parseInt(institutionValue, 10) + 1).toString())
          }
          if ("Graduated" in normalizedEducation) {
            let graduated = normalizedEducation.Graduated;
            1 === graduated || "1" === graduated || true === graduated || "true" === graduated
              ? normalizedEducation.Graduated = "Yes"
              : (0 === graduated || "0" === graduated || 2 === graduated || "2" === graduated || false === graduated || "false" === graduated)
                && (normalizedEducation.Graduated = "No")
          }
          if ("Degree" in normalizedEducation) {
            let degree = normalizedEducation.Degree;
            if ("string" == typeof degree) {
              let degreeLower = degree.toLowerCase();
              degreeLower.includes("master")
                ? normalizedEducation.Degree = "Masters"
                : degreeLower.includes("bachelor")
                  ? normalizedEducation.Degree = "Bachelors"
                  : degreeLower.includes("associate")
                    ? normalizedEducation.Degree = "Associates"
                    : degreeLower.includes("doctor")
                      ? normalizedEducation.Degree = "Doctorate"
                      : degreeLower.includes("high school")
                        ? normalizedEducation.Degree = "High School Diploma"
                        : degreeLower.includes("ged") && (normalizedEducation.Degree = "GED")
            }
          }
          return normalizedEducation
        }))),
    answer
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizePaycomAnswer", () => normalizePaycomAnswer)
