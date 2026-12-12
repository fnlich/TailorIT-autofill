import { sendToBackground } from "../../platform/messaging";
import { checkpoint } from "./cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { resolveCurrentJobId } from "../../utils/current-job-id";
import { DEFAULT_AUTOFILL_COVER_LETTER_PROMPT } from "../../constants/fill/methods";
export { DEFAULT_AUTOFILL_COVER_LETTER_PROMPT };
function normalizeLabel(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function isTextInputElement(element) {
  if (!element) return false;
  const tagName = element.tagName?.toLowerCase();
  const inputType = (element.type || element.getAttribute?.("type") || "")?.toLowerCase() ?? "";
  return tagName === "textarea" || (tagName === "input" ? !["button", "checkbox", "file", "hidden", "image", "radio", "reset", "submit"].includes(inputType) : element.isContentEditable || element.getAttribute?.("contenteditable") === "true");
}
function isCoverLetterLabel(label) {
  const normalizedLabel = normalizeLabel(label ?? "");
  return !(!normalizedLabel.includes("cover letter") || /\b(upload|attach|attachment|attached|file|resume|cv)\b/.test(normalizedLabel) || /^(do|did|have|has|will|would|can|could|is|are)\b/.test(normalizedLabel));
}
function isTextCoverLetterRule(rule) {
  return rule.type === FIELD_TYPE.TEXT && isTextInputElement(rule.$input) && isCoverLetterLabel(rule.label);
}
export function markTextCoverLetterRules(rules = []) {
  return rules.map(rule => {
    const children = rule.children;
    const markedRule = isTextCoverLetterRule(rule) ? {
      ...rule,
      type: FIELD_TYPE.COVER_LETTER
    } : rule;
    return Array.isArray(children) ? {
      ...markedRule,
      children: markTextCoverLetterRules(children)
    } : markedRule;
  });
}
export function prepareCoverLetterFillTask({
  rules,
  task,
  ...requestOptions
}: Record<string, any>) {
  const markedRules = markTextCoverLetterRules(rules);
  const coverLetterRules = findCoverLetterRules(markedRules);
  if (task) {
    for (const coverLetterRule of coverLetterRules) if (!task.rules.some(taskRule => taskRule.$input === coverLetterRule.$input)) task.rules.push(coverLetterRule);
    return {
      rules: markedRules,
      task
    };
  }
  const startCoverLetterRequest = (coverLetter = requestOptions.coverLetter) => startAutofillCoverLetterRequest({
    ...requestOptions,
    coverLetter,
    rules: markedRules
  });
  return {
    rules: markedRules,
    task: coverLetterRules.length ? {
      rules: coverLetterRules,
      coverLetterRequest: startCoverLetterRequest(),
      startCoverLetterRequest,
      lateRequestAttempted: false
    } : null
  };
}
export function findCoverLetterRules(rules = []) {
  const coverLetterRules = [];
  for (const rule of rules) {
    if (rule.type === FIELD_TYPE.COVER_LETTER) coverLetterRules.push(rule);
    const children = rule.children;
    if (Array.isArray(children)) coverLetterRules.push(...findCoverLetterRules(children));
  }
  return coverLetterRules;
}
export function withoutCoverLetterRules(rules = []) {
  return rules.filter(rule => rule.type !== FIELD_TYPE.COVER_LETTER).map(rule => {
    const children = rule.children;
    return Array.isArray(children) ? {
      ...rule,
      children: withoutCoverLetterRules(children)
    } : rule;
  });
}
function hasCoverLetterMarkdown(coverLetter) {
  return !!coverLetter?.markdown?.trim();
}
export function parseAutofillCoverLetterResumeId(resumeId) {
  if (resumeId == null || resumeId === "") return;
  if (typeof resumeId === "number") {
    if (!Number.isSafeInteger(resumeId) || resumeId <= 0) throw Error("Invalid or imprecise cover letter resume ID");
    return resumeId;
  }
  const trimmedResumeId = resumeId.trim();
  return trimmedResumeId || undefined;
}
export function getCurrentAutofillJobId(explicitJobId) {
  const pageUrl = typeof window !== "undefined" ? window.location.href : "";
  return resolveCurrentJobId({
    explicitJobId,
    pageUrl
  });
}
async function requestAutofillCoverLetter(payload) {
  const response = await sendToBackground({
    name: "generateAutofillCoverLetter",
    body: payload
  });
  return response?.data ?? null;
}
export function startAutofillCoverLetterRequest({
  rules,
  coverLetter,
  jobId,
  userPrompt,
  resumeId,
  tailorId,
  coverLetterId,
  generateCoverLetter = requestAutofillCoverLetter
}: Record<string, any>) {
  const coverLetterRules = findCoverLetterRules(rules);
  if (!coverLetterRules.length || hasCoverLetterMarkdown(coverLetter)) return null;
  const currentJobId = getCurrentAutofillJobId(jobId);
  const effectivePrompt = userPrompt?.trim() || DEFAULT_AUTOFILL_COVER_LETTER_PROMPT;
  if (!currentJobId || !effectivePrompt) return null;
  const parsedResumeId = parseAutofillCoverLetterResumeId(resumeId);
  // 2026-12-11 (the owner: "If Coverletter settings is just Only when the application requires it and coverletter on
  // application is optional, should not make the coverletter and don't have to upload it"): the ask says whether the
  // form requires one of its cover-letter boxes, so under that setting the worker writes no letter for boxes that are
  // all optional (src/background/engine/handlers.ts generateAutofillCoverLetter).
  const required = coverLetterRules.some(rule => rule.required === true);
  const payload = {
    jobId: currentJobId,
    userPrompt: effectivePrompt,
    ...(parsedResumeId ? {
      resumeId: parsedResumeId
    } : {}),
    ...(tailorId ? {
      tailorId
    } : {}),
    ...(coverLetterId ? {
      coverLetterId
    } : {}),
    ...(required ? {
      required: true
    } : {})
  };
  return generateCoverLetter(payload).then(result => {
    const generatedCoverLetter = result ?? null;
    if (generatedCoverLetter?.coverLetterId) notifyCoverLetterGenerated(generatedCoverLetter);
    return generatedCoverLetter;
  }).catch(() => null);
}
const coverLetterGeneratedListeners = new Set();
export function onAutofillCoverLetterGenerated(listener) {
  coverLetterGeneratedListeners.add(listener);
  return () => coverLetterGeneratedListeners.delete(listener);
}
function notifyCoverLetterGenerated(coverLetter) {
  for (const listener of coverLetterGeneratedListeners) try {
    listener(coverLetter);
  } catch (error) {
    console.warn("[autofill cover letter] listener threw", error);
  }
}
function findCoverLetterAnswerText(answer, coverLetterRules = []) {
  const findUniqueAnswer = entries => {
    for (const rule of coverLetterRules) {
      const normalizedLabel = normalizeLabel(rule.label);
      if (!normalizedLabel) continue;
      const values = entries.filter(([key]) => normalizeLabel(key) === normalizedLabel).map(([, value]) => toAnswerText(value)).filter(Boolean);
      const uniqueValues = [...new Set(values)];
      if (uniqueValues.length > 1) return null;
      if (uniqueValues.length === 1) return uniqueValues[0];
    }
    return "";
  };
  const regularAnswer = findUniqueAnswer(Object.entries(answer?.regular ?? {}));
  return regularAnswer === null ? "" : regularAnswer || (findUniqueAnswer((answer?.fillDataList ?? []).filter(fillData => typeof fillData?.name === "string").map(fillData => [fillData.name, fillData.value])) ?? "");
}
function toAnswerText(value) {
  return Array.isArray(value) ? value.filter(item => typeof item === "string").map(item => item.trim()).find(Boolean) ?? "" : typeof value === "string" ? value.trim() : "";
}
export async function resolveCoverLetterTextForFill({
  coverLetter,
  coverLetterRequest,
  answer,
  coverLetterRules
}) {
  const coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
  if (coverLetterText) return coverLetterText;
  const generatedCoverLetter = coverLetterRequest ? await coverLetterRequest : null;
  const generatedText = formatCoverLetterMarkdownAsText(generatedCoverLetter?.markdown);
  return generatedText || findCoverLetterAnswerText(answer, coverLetterRules);
}
export async function fillCoverLetterTask({
  coverLetterRules = [],
  coverLetter,
  coverLetterRequest,
  answer,
  operationConfig,
  updateMissedProgress
}) {
  if (!coverLetterRules.length) return;
  const coverLetterText = await resolveCoverLetterTextForFill({
    coverLetter,
    coverLetterRequest,
    answer,
    coverLetterRules
  });
  checkpoint();
  const fillOperation = operationConfig[FIELD_TYPE.COVER_LETTER] ?? operationConfig[FIELD_TYPE.TEXT];
  if (!coverLetterText || !fillOperation) {
    for (const missedRule of coverLetterRules) updateMissedProgress?.(missedRule.label);
    return;
  }
  const answersByLabel = Object.fromEntries(coverLetterRules.map(rule => [rule.label, coverLetterText]));
  for (const coverLetterRule of coverLetterRules) {
    checkpoint();
    await fillOperation(coverLetterRule, answersByLabel);
  }
}
function withCoverLetterOperation(operationConfig) {
  return {
    ...operationConfig,
    [FIELD_TYPE.COVER_LETTER]: operationConfig[FIELD_TYPE.COVER_LETTER] ?? operationConfig[FIELD_TYPE.TEXT]
  };
}
export async function fillPreparedCoverLetterTask({
  task,
  coverLetterRules = task?.rules,
  coverLetter,
  answer,
  operationConfig,
  updateMissedProgress
}) {
  if (!task || !coverLetterRules?.length) return;
  let coverLetterRequest = task.coverLetterRequest;
  if (!(coverLetterRequest || task.lateRequestAttempted)) {
    task.lateRequestAttempted = true;
    coverLetterRequest = task.startCoverLetterRequest(coverLetter);
    task.coverLetterRequest = coverLetterRequest;
  }
  await fillCoverLetterTask({
    coverLetterRules,
    coverLetter,
    coverLetterRequest,
    answer,
    updateMissedProgress,
    operationConfig: withCoverLetterOperation(operationConfig)
  });
}
function decodeHtmlEntities(text) {
  return text.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
}
function stripLeadingHeader(text) {
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  const salutationIndex = lines.findIndex(line => /^(dear\b|to\b.*hiring manager|i am applying\b|i'?m applying\b)/i.test(line));
  return salutationIndex <= 0 ? lines.join("\n\n") : lines.slice(salutationIndex).join("\n\n");
}
function stripSignature(text) {
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  if (lines.length <= 1) return lines.join("\n\n");
  const lastLine = lines.at(-1) ?? "";
  const secondLastLine = lines.at(-2) ?? "";
  const isClosingLine = /^(thank you|thanks|sincerely|best|regards|warm regards)\b/i.test(secondLastLine);
  const isShortClosing = isClosingLine && !/[.;:!?]$/.test(secondLastLine) && secondLastLine.split(/\s+/).length <= 4;
  const isNameLine = /^[A-Za-z][A-Za-z .'-]{1,60}$/.test(lastLine) && !/[.!?]$/.test(lastLine);
  return isShortClosing && isNameLine ? lines.slice(0, -2).join("\n\n") : isClosingLine && isNameLine ? lines.slice(0, -1).join("\n\n") : lines.join("\n\n");
}
export function formatCoverLetterMarkdownAsText(markdown) {
  if (!markdown?.trim()) return "";
  const withoutHtml = decodeHtmlEntities(markdown.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+[A-Za-z_:][A-Za-z0-9_:.-]*(?:\s*=\s*(?:"[^"<>]*"|'[^'<>]*'|[^\s<>]+))?)*\s*\/?>/g, ""));
  const plainText = withoutHtml.replace(/<br\s*\/?>/gi, "\n").replace(/\r\n/g, "\n").replace(/```[\s\S]*?```/g, codeBlock => codeBlock.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "").trim()).replace(/`([^`]+)`/g, "$1").replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^>\s?/gm, "").replace(/^#{1,6}\s*/gm, "").replace(/^\s*[-*+]\s+/gm, "").replace(/^\s*\d+\.\s+/gm, "").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "$1").replace(/(?<!_)_([^_]+)_(?!_)/g, "$1").replace(/\n{3,}/g, "\n\n").trim();
  return stripSignature(stripLeadingHeader(plainText));
}
export function applyCoverLetterTextToAnswer(answer, coverLetter, labels = ["Cover Letter"]) {
  const coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
  if (!coverLetterText) return answer;
  const normalizedLabels = new Set(labels.map(label => normalizeLabel(label)));
  const matchesCoverLetterLabel = name => !!name && normalizedLabels.has(normalizeLabel(name));
  let hasChanged = false;
  const regular = Object.fromEntries(Object.entries(answer.regular ?? {}).map(([key, value]) => matchesCoverLetterLabel(key) ? (hasChanged = true, [key, coverLetterText]) : [key, value]));
  const fillDataList = answer.fillDataList?.map(fillData => matchesCoverLetterLabel(fillData?.name) ? (hasChanged = true, {
    ...fillData,
    value: coverLetterText
  }) : fillData);
  return hasChanged ? {
    ...answer,
    regular,
    ...(fillDataList ? {
      fillDataList
    } : {})
  } : answer;
}
