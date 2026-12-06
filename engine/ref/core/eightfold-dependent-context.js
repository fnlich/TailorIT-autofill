var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isEightfoldDependentApplicationUrl(url) {
  if ("string" != typeof url || url.length > 4096) return false;
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.eightfold\.ai$/i.test(parsedUrl.hostname))
      return false;
    return "/careers/apply" === parsedUrl.pathname
        && 1 === parsedUrl.searchParams.getAll("pid").length
        && /^\d+$/.test(parsedUrl.searchParams.get("pid") || "")
      || /^\/careers\/(?:apply\/[A-Za-z0-9_-]+|job\/[A-Za-z0-9_-]+\/apply)\/?$/.test(parsedUrl.pathname)
  } catch {
    return false
  }
}
function isEightfoldDependentIdentity(value) {
  return "string" == typeof value && /^[A-Za-z0-9_.:-]{1,200}$/.test(value)
}
function parseEightfoldDependentFields(fields) {
  if (!Array.isArray(fields) || !fields.length || fields.length > 8) return;
  let parsedFields = [];
  for (let field of fields) {
    if (!field
      || Object.keys(field).some(key => !["fieldId", "inputId", "label", "options"].includes(key))
      || !isEightfoldDependentIdentity(field.fieldId)
      || !isEightfoldDependentIdentity(field.inputId)
      || "Details" !== field.label
      || !Array.isArray(field.options)
      || !field.options.length
      || field.options.length > 100
      || field.options.some(option => "string" != typeof option || !option.trim() || option.length > 256 || /[\r\n\u0000]/.test(option))
      || new Set(field.options).size !== field.options.length)
      return;
    parsedFields.push({
      fieldId: field.fieldId,
      inputId: field.inputId,
      label: "Details",
      options: [...field.options]
    })
  }
  if (new Set(parsedFields.map(parsedField => parsedField.fieldId)).size === parsedFields.length
    && new Set(parsedFields.map(parsedField => parsedField.inputId)).size === parsedFields.length)
    return parsedFields
}
function parseEightfoldDependentContexts(contexts) {
  if (!Array.isArray(contexts) || contexts.length > 8) return;
  let allowedParentAnswers = [
      "Other", "Professional Association", "Job Board/Job Search Site", "Career Fair/Recruiting Event",
      "Company Website", "Digital/Online Advertisement", "Referral", "University/College",
      "Military Transition Programme", "Email Campaign/Newsletter", "Recruiter Outreach", "Social Media",
      "Agency", "Print Advertisement"
    ],
    parsedContexts = [];
  for (let context of contexts) {
    if (!context
      || Object.keys(context)
        .some(key => !["fieldId", "inputId", "parentFieldId", "parentInputId", "parentLabel", "parentAnswer", "observedAt"].includes(key))
      || ![context.fieldId, context.inputId, context.parentFieldId, context.parentInputId].every(isEightfoldDependentIdentity)
      || "How did you hear about this position?" !== context.parentLabel
      || !allowedParentAnswers.includes(context.parentAnswer)
      || !Number.isFinite(context.observedAt))
      return;
    parsedContexts.push({
      fieldId: context.fieldId,
      inputId: context.inputId,
      parentFieldId: context.parentFieldId,
      parentInputId: context.parentInputId,
      parentLabel: context.parentLabel,
      parentAnswer: context.parentAnswer,
      observedAt: context.observedAt
    })
  }
  if (new Set(parsedContexts.map(parsedContext => parsedContext.inputId)).size === parsedContexts.length
    && new Set(parsedContexts.map(parsedContext => parsedContext.fieldId)).size === parsedContexts.length)
    return parsedContexts
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isEightfoldDependentApplicationUrl",
    () => isEightfoldDependentApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "isEightfoldDependentIdentity",
    () => isEightfoldDependentIdentity
  ),
  parcelHelpers.export(
    exports,
    "parseEightfoldDependentFields",
    () => parseEightfoldDependentFields
  ),
  parcelHelpers.export(
    exports,
    "parseEightfoldDependentContexts",
    () => parseEightfoldDependentContexts
  )
