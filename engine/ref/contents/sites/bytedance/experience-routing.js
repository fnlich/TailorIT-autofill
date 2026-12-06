var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getByteDanceExperienceKind(experience) {
  let jobTypeKeys = ["Job Type", "jobType", "job_type", "Employment Type", "employmentType", "employment_type"];
  for (let key of jobTypeKeys) {
    let jobType = experience[key];
    if ("string" == typeof jobType && jobType.trim())
      return /\bintern(?:ship)?\b|\u5b9e\u4e60/i.test(jobType) ? "internship" : "work"  // \u5b9e\u4e60 = "internship" (Chinese)
  }
  return "work"
}
function splitByteDanceExperience(experiences) {
  return {
    work: experiences.filter(experience => "work" === getByteDanceExperienceKind(experience)),
    internship: experiences.filter(experience => "internship" === getByteDanceExperienceKind(experience))
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getByteDanceExperienceKind", () => getByteDanceExperienceKind),
  parcelHelpers.export(exports, "splitByteDanceExperience", () => splitByteDanceExperience)
