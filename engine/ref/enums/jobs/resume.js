var TEMPLATE_ID,
  RESUME_UPDATE_SECTION,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "TEMPLATE_ID", () => TEMPLATE_ID),
  parcelHelpers.export(exports, "RESUME_UPDATE_SECTION", () => RESUME_UPDATE_SECTION),
  function (TEMPLATE_ID) {
    TEMPLATE_ID.standard = "Standard",
      TEMPLATE_ID.compact = "Compact"
  }(TEMPLATE_ID || (TEMPLATE_ID = {})),
  function (RESUME_UPDATE_SECTION) {
    RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.personalInfo = 2] = "personalInfo",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.summary = 1] = "summary",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.education = 3] = "education",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.workExperience = 4] = "workExperience",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.skills = 5] = "skills",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.resumeAttr = 6] = "resumeAttr",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.projects = 7] = "projects",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.certifications = 8] = "certifications",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.achievements = 9] = "achievements",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.languages = 10] = "languages",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.publications = 11] = "publications",
      RESUME_UPDATE_SECTION[RESUME_UPDATE_SECTION.extracurricularExperience = 12] = "extracurricularExperience"
  }(RESUME_UPDATE_SECTION || (RESUME_UPDATE_SECTION = {}))
