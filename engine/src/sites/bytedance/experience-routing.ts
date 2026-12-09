import { JOB_TYPE_KEYS } from "../../constants/sites/bytedance";
export function getByteDanceExperienceKind(experience) {
  for (const key of JOB_TYPE_KEYS) {
    const jobType = experience[key];
    if (typeof jobType === "string" && jobType.trim()) return /\bintern(?:ship)?\b|\u5b9e\u4e60/i.test(jobType) ? "internship" : "work"; // \u5b9e\u4e60 = "internship" (Chinese)
  }
  return "work";
}
export function splitByteDanceExperience(experiences) {
  return {
    work: experiences.filter(experience => getByteDanceExperienceKind(experience) === "work"),
    internship: experiences.filter(experience => getByteDanceExperienceKind(experience) === "internship")
  };
}
