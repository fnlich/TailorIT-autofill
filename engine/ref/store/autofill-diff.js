var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "EDU_FIELD_MAP", () => EDU_FIELD_MAP),
  parcelHelpers.export(exports, "WORK_FIELD_MAP", () => WORK_FIELD_MAP),
  parcelHelpers.export(exports, "diffArrayFields", () => diffArrayFields),
  parcelHelpers.export(exports, "diffPersonalFields", () => diffPersonalFields);
let serializeStringList = list => JSON.stringify(Array.isArray(list) ? list.map(item => "string" == typeof item ? item : `${item ?? ""}`) : []),
  PERSONAL_FIELD_MAP = {
    firstName: profile => profile?.personalInfo?.firstName ?? "",
    middleName: profile => profile?.personalInfo?.middleName ?? "",
    lastName: profile => profile?.personalInfo?.lastName ?? "",
    preferredFirstName: profile => profile?.personalInfo?.preferredFirstName ?? "",
    preferredMiddleName: profile => profile?.personalInfo?.preferredMiddleName ?? "",
    preferredLastName: profile => profile?.personalInfo?.preferredLastName ?? "",
    email: profile => profile?.personalInfo?.email ?? "",
    phoneType: profile => profile?.phoneType ?? "",
    phoneCountryCode: profile => profile?.phoneCountryCode ?? "",
    phone: profile => profile?.personalInfo?.phone_number ?? "",
    country: profile => profile?.location?.country ?? "",
    state: profile => profile?.location?.state ?? profile?.state ?? "",
    city: profile => profile?.location?.city ?? "",
    county: profile => profile?.location?.county ?? "",
    addressLine: profile => profile?.addressLine ?? "",
    postalCode: profile => profile?.location?.postCode ?? "",
    linkedinUrl: profile => profile?.personalInfo?.linkedin_link || profile?.personalInfo?.linkedin || "",
    githubUrl: profile => profile?.personalInfo?.github_link || profile?.personalInfo?.github_url || "",
    websiteUrl: profile => profile?.personalInfo?.personal_site_link || profile?.personalInfo?.personal_site || ""
  },
  EDU_FIELD_MAP = {
    schoolName: education => education?.organization ?? "",
    accreditation: education => education?.accreditation ?? "",
    gap: education => education?.gpa ?? "",
    startDate: education => education?.dates?.start_date ?? "",
    endDate: education => education?.dates?.completion_date ?? "",
    isCurrent: education => `${education?.dates?.is_current ?? ""}`
  },
  WORK_FIELD_MAP = {
    companyName: workExperience => workExperience?.organization ?? "",
    jobTitle: workExperience => workExperience?.job_title ?? "",
    city: workExperience => workExperience?.location ?? "",
    startDate: workExperience => workExperience?.dates?.start_date ?? "",
    endDate: workExperience => workExperience?.dates?.is_current ? "Present" : workExperience?.dates?.completion_date ?? "",
    summary: workExperience => workExperience?.summary ?? "",
    jobDescription: workExperience => serializeStringList(workExperience?.job_descriptions)
  },
  diffArrayFields = (previousItems, nextItems, fieldMap, prefix, changedFields) => {
    for (let i = 0; i < nextItems.length; i++)
      for (let[fieldName, getFieldValue]of Object.entries(fieldMap))
        getFieldValue(previousItems[i]) !== getFieldValue(nextItems[i])
          && changedFields.push(`${prefix}.${i}.${fieldName}`)
  },
  diffPersonalFields = (previousInfo, nextInfo, changedFields) => {
    for (let[fieldName, getFieldValue]of Object.entries(PERSONAL_FIELD_MAP))
      getFieldValue(previousInfo) !== getFieldValue(nextInfo) && changedFields.push(`personal.${fieldName}`)
  }
