import { ALLOWED_PARENT_ANSWERS } from "../constants/core";
export function isEightfoldDependentApplicationUrl(url) {
  if (typeof url !== "string" || url.length > 4096) return false;
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.eightfold\.ai$/i.test(parsedUrl.hostname)) return false;
    return parsedUrl.pathname === "/careers/apply" && parsedUrl.searchParams.getAll("pid").length === 1 && /^\d+$/.test(parsedUrl.searchParams.get("pid") || "") || /^\/careers\/(?:apply\/[A-Za-z0-9_-]+|job\/[A-Za-z0-9_-]+\/apply)\/?$/.test(parsedUrl.pathname);
  } catch {
    return false;
  }
}
export function isEightfoldDependentIdentity(value) {
  return typeof value === "string" && /^[A-Za-z0-9_.:-]{1,200}$/.test(value);
}
export function parseEightfoldDependentFields(fields) {
  if (!Array.isArray(fields) || !fields.length || fields.length > 8) return;
  const parsedFields = [];
  for (const field of fields) {
    if (!field || Object.keys(field).some(key => !["fieldId", "inputId", "label", "options"].includes(key)) || !isEightfoldDependentIdentity(field.fieldId) || !isEightfoldDependentIdentity(field.inputId) || field.label !== "Details" || !Array.isArray(field.options) || !field.options.length || field.options.length > 100 || field.options.some(option => typeof option !== "string" || !option.trim() || option.length > 256 || /[\r\n\u0000]/.test(option)) || new Set(field.options).size !== field.options.length) return;
    parsedFields.push({
      fieldId: field.fieldId,
      inputId: field.inputId,
      label: "Details",
      options: [...field.options]
    });
  }
  if (new Set(parsedFields.map(parsedField => parsedField.fieldId)).size === parsedFields.length && new Set(parsedFields.map(parsedField => parsedField.inputId)).size === parsedFields.length) return parsedFields;
}
export function parseEightfoldDependentContexts(contexts) {
  if (!Array.isArray(contexts) || contexts.length > 8) return;
  const parsedContexts = [];
  for (const context of contexts) {
    if (!context || Object.keys(context).some(key => !["fieldId", "inputId", "parentFieldId", "parentInputId", "parentLabel", "parentAnswer", "observedAt"].includes(key)) || ![context.fieldId, context.inputId, context.parentFieldId, context.parentInputId].every(isEightfoldDependentIdentity) || context.parentLabel !== "How did you hear about this position?" || !ALLOWED_PARENT_ANSWERS.includes(context.parentAnswer) || !Number.isFinite(context.observedAt)) return;
    parsedContexts.push({
      fieldId: context.fieldId,
      inputId: context.inputId,
      parentFieldId: context.parentFieldId,
      parentInputId: context.parentInputId,
      parentLabel: context.parentLabel,
      parentAnswer: context.parentAnswer,
      observedAt: context.observedAt
    });
  }
  if (new Set(parsedContexts.map(parsedContext => parsedContext.inputId)).size === parsedContexts.length && new Set(parsedContexts.map(parsedContext => parsedContext.fieldId)).size === parsedContexts.length) return parsedContexts;
}
