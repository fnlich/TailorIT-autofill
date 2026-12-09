// Constant values of fill/crawler: each defined here once and imported where it is used.
import { FIELD_TYPE } from "../core-enums";
// fill/crawler/new-base
export const RULE_DOM_KEYS = ["$input", "$label", "$fieldRow", "children", "$checkboxs", "$radioParent", "$radios", "__zohoClusterRoot", "__zohoSemanticType"];
// one value for fill/crawler/new-base, sites/breezy/rules
export const HARDCODE_KEY = {
  education: "education",
  workExperience: "workExperience"
};
// fill/crawler/new-base
export const CONFIG = {
  matches: ["<all_urls>"],
  all_frames: true
};
// fill/crawler/new-base (in initUserData)
export const STATE_RESIDE_PATTERN = /^.*state.*reside\sin.*$/i;
// one value for fill/crawler/new-base, fill/methods/track
export const ERROR_CLASS_NAMES = ["field-error-msg", "helper-text--error"];
// fill/crawler/new-base (in getFormElementExecutor)
export const HARD_CODE_KEY_BY_TYPE = {
  [FIELD_TYPE.EDUCATION]: HARDCODE_KEY.education,
  [FIELD_TYPE.EMPLOYMENT]: HARDCODE_KEY.workExperience
};
// fill/crawler/target
export const HIRINGTHING_DOMAINS = ["hiringthing.com", "oasisrecruit.com", "elevate-ats.com", "prismhr-hire.com", "gnahiring.com", "rippling-ats.com"];
