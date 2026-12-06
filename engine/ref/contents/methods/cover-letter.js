var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "DEFAULT_AUTOFILL_COVER_LETTER_PROMPT",
    () => DEFAULT_AUTOFILL_COVER_LETTER_PROMPT
  ),
  parcelHelpers.export(exports, "markTextCoverLetterRules", () => markTextCoverLetterRules),
  parcelHelpers.export(exports, "prepareCoverLetterFillTask", () => prepareCoverLetterFillTask),
  parcelHelpers.export(exports, "findCoverLetterRules", () => findCoverLetterRules),
  parcelHelpers.export(exports, "withoutCoverLetterRules", () => withoutCoverLetterRules),
  parcelHelpers.export(
    exports,
    "parseAutofillCoverLetterResumeId",
    () => parseAutofillCoverLetterResumeId
  ),
  parcelHelpers.export(exports, "getCurrentAutofillJobId", () => getCurrentAutofillJobId),
  parcelHelpers.export(
    exports,
    "startAutofillCoverLetterRequest",
    () => startAutofillCoverLetterRequest
  ),
  parcelHelpers.export(
    exports,
    "onAutofillCoverLetterGenerated",
    () => onAutofillCoverLetterGenerated
  ),
  parcelHelpers.export(
    exports,
    "resolveCoverLetterTextForFill",
    () => resolveCoverLetterTextForFill
  ),
  parcelHelpers.export(exports, "fillCoverLetterTask", () => fillCoverLetterTask),
  parcelHelpers.export(
    exports,
    "fillPreparedCoverLetterTask",
    () => fillPreparedCoverLetterTask
  ),
  parcelHelpers.export(
    exports,
    "formatCoverLetterMarkdownAsText",
    () => formatCoverLetterMarkdownAsText
  ),
  parcelHelpers.export(
    exports,
    "applyCoverLetterTextToAnswer",
    () => applyCoverLetterTextToAnswer
  );
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _currentJobId = require("~utils/current-job-id");
let DEFAULT_AUTOFILL_COVER_LETTER_PROMPT = "Write a tailored cover letter for this job application using the candidate's resume and the job description. Keep it concise, specific, and employer-facing: open with clear interest in the role, connect the candidate's most relevant experience to the company's needs, and close with a confident next step. Do not invent facts, do not include placeholders, and output only the cover letter text.";
function normalizeLabel(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
}
function isTextInputElement(element) {
  if (!element) return false;
  let tagName = element.tagName?.toLowerCase(),
    inputType = (element.type || element.getAttribute?.("type") || "")?.toLowerCase() ?? "";
  return "textarea" === tagName
    || ("input" === tagName
      ? !["button", "checkbox", "file", "hidden", "image", "radio", "reset", "submit"].includes(inputType)
      : element.isContentEditable || element.getAttribute?.("contenteditable") === "true")
}
function isCoverLetterLabel(label) {
  let normalizedLabel = normalizeLabel(label ?? "");
  return !(!normalizedLabel.includes("cover letter")
    || /\b(upload|attach|attachment|attached|file|resume|cv)\b/.test(normalizedLabel)
    || /^(do|did|have|has|will|would|can|could|is|are)\b/.test(normalizedLabel))
}
function isTextCoverLetterRule(rule) {
  return rule.type === _enums.FIELD_TYPE.TEXT && isTextInputElement(rule.$input) && isCoverLetterLabel(rule.label)
}
function markTextCoverLetterRules(rules = []) {
  return rules.map(rule => {
    let children = rule.children,
      markedRule = isTextCoverLetterRule(rule) ? { ...rule, type: _enums.FIELD_TYPE.COVER_LETTER } : rule;
    return Array.isArray(children) ? { ...markedRule, children: markTextCoverLetterRules(children) } : markedRule
  })
}
function prepareCoverLetterFillTask({ rules: rules, task: task, ...requestOptions }) {
  let markedRules = markTextCoverLetterRules(rules),
    coverLetterRules = findCoverLetterRules(markedRules);
  if (task) {
    for (let coverLetterRule of coverLetterRules)
      task.rules.some(taskRule => taskRule.$input === coverLetterRule.$input) || task.rules.push(coverLetterRule);
    return { rules: markedRules, task: task }
  }
  let startCoverLetterRequest = (coverLetter = requestOptions.coverLetter) => startAutofillCoverLetterRequest({ ...requestOptions, coverLetter: coverLetter, rules: markedRules });
  return {
    rules: markedRules,
    task: coverLetterRules.length
      ? {
        rules: coverLetterRules,
        coverLetterRequest: startCoverLetterRequest(),
        startCoverLetterRequest: startCoverLetterRequest,
        lateRequestAttempted: false
      }
      : null
  }
}
function findCoverLetterRules(rules = []) {
  let coverLetterRules = [];
  for (let rule of rules) {
    rule.type === _enums.FIELD_TYPE.COVER_LETTER && coverLetterRules.push(rule);
    let children = rule.children;
    Array.isArray(children) && coverLetterRules.push(...findCoverLetterRules(children))
  }
  return coverLetterRules
}
function withoutCoverLetterRules(rules = []) {
  return rules.filter(rule => rule.type !== _enums.FIELD_TYPE.COVER_LETTER)
    .map(rule => {
      let children = rule.children;
      return Array.isArray(children) ? { ...rule, children: withoutCoverLetterRules(children) } : rule
    })
}
function hasCoverLetterMarkdown(coverLetter) {
  return !!coverLetter?.markdown?.trim()
}
function parseAutofillCoverLetterResumeId(resumeId) {
  if (null == resumeId || "" === resumeId) return;
  if ("number" == typeof resumeId) {
    if (!Number.isSafeInteger(resumeId) || resumeId <= 0)
      throw Error("Invalid or imprecise cover letter resume ID");
    return resumeId
  }
  let trimmedResumeId = resumeId.trim();
  return trimmedResumeId || undefined
}
function getCurrentAutofillJobId(explicitJobId) {
  let pageUrl = "undefined" != typeof window ? window.location.href : "";
  return (0, _currentJobId.resolveCurrentJobId)({ explicitJobId: explicitJobId, pageUrl: pageUrl })
}
async function requestAutofillCoverLetter(payload) {
  let response = await (0, _messaging.sendToBackground)({ name: "generateAutofillCoverLetter", body: payload });
  return response?.data ?? null
}
function startAutofillCoverLetterRequest({
  rules: rules,
  coverLetter: coverLetter,
  jobId: jobId,
  userPrompt: userPrompt,
  resumeId: resumeId,
  tailorId: tailorId,
  coverLetterId: coverLetterId,
  generateCoverLetter: generateCoverLetter = requestAutofillCoverLetter
}) {
  let coverLetterRules = findCoverLetterRules(rules);
  if (!coverLetterRules.length || hasCoverLetterMarkdown(coverLetter)) return null;
  let currentJobId = getCurrentAutofillJobId(jobId),
    effectivePrompt = userPrompt?.trim() || DEFAULT_AUTOFILL_COVER_LETTER_PROMPT;
  if (!currentJobId || !effectivePrompt) return null;
  let parsedResumeId = parseAutofillCoverLetterResumeId(resumeId),
    payload = {
      jobId: currentJobId,
      userPrompt: effectivePrompt,
      ...parsedResumeId ? { resumeId: parsedResumeId } : {},
      ...tailorId ? { tailorId: tailorId } : {},
      ...coverLetterId ? { coverLetterId: coverLetterId } : {}
    };
  return generateCoverLetter(payload)
    .then(result => {
      let generatedCoverLetter = result ?? null;
      return generatedCoverLetter?.coverLetterId && notifyCoverLetterGenerated(generatedCoverLetter),
        generatedCoverLetter
    })
    .catch(() => null)
}
let coverLetterGeneratedListeners = new Set;
function onAutofillCoverLetterGenerated(listener) {
  return coverLetterGeneratedListeners.add(listener),
    () => coverLetterGeneratedListeners.delete(listener)
}
function notifyCoverLetterGenerated(coverLetter) {
  for (let listener of coverLetterGeneratedListeners)
    try {
      listener(coverLetter)
    } catch (error) {
      console.warn("[autofill cover letter] listener threw", error)
    }
}
function findCoverLetterAnswerText(answer, coverLetterRules = []) {
  let findUniqueAnswer = entries => {
      for (let rule of coverLetterRules) {
        let normalizedLabel = normalizeLabel(rule.label);
        if (!normalizedLabel) continue;
        let values = entries
            .filter(([key]) => normalizeLabel(key) === normalizedLabel)
            .map(([, value]) => toAnswerText(value))
            .filter(Boolean),
          uniqueValues = [...new Set(values)];
        if (uniqueValues.length > 1) return null;
        if (1 === uniqueValues.length) return uniqueValues[0]
      }
      return ""
    },
    regularAnswer = findUniqueAnswer(Object.entries(answer?.regular ?? {}));
  return null === regularAnswer
    ? ""
    : regularAnswer
      || (findUniqueAnswer((answer?.fillDataList ?? []).filter(fillData => "string" == typeof fillData?.name)
          .map(fillData => [fillData.name, fillData.value]))
        ?? "")
}
function toAnswerText(value) {
  return Array.isArray(value)
    ? value.filter(item => "string" == typeof item).map(item => item.trim()).find(Boolean) ?? ""
    : "string" == typeof value ? value.trim() : ""
}
async function resolveCoverLetterTextForFill({
  coverLetter: coverLetter,
  coverLetterRequest: coverLetterRequest,
  answer: answer,
  coverLetterRules: coverLetterRules
}) {
  let coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
  if (coverLetterText) return coverLetterText;
  let generatedCoverLetter = coverLetterRequest ? await coverLetterRequest : null,
    generatedText = formatCoverLetterMarkdownAsText(generatedCoverLetter?.markdown);
  return generatedText || findCoverLetterAnswerText(answer, coverLetterRules)
}
async function fillCoverLetterTask({
  coverLetterRules: coverLetterRules = [],
  coverLetter: coverLetter,
  coverLetterRequest: coverLetterRequest,
  answer: answer,
  operationConfig: operationConfig,
  updateMissedProgress: updateMissedProgress
}) {
  if (!coverLetterRules.length) return;
  let coverLetterText = await resolveCoverLetterTextForFill({
    coverLetter: coverLetter,
    coverLetterRequest: coverLetterRequest,
    answer: answer,
    coverLetterRules: coverLetterRules
  });
  (0, _cancellation.checkpoint)();
  let fillOperation = operationConfig[_enums.FIELD_TYPE.COVER_LETTER] ?? operationConfig[_enums.FIELD_TYPE.TEXT];
  if (!coverLetterText || !fillOperation) {
    for (let missedRule of coverLetterRules) updateMissedProgress?.(missedRule.label);
    return
  }
  let answersByLabel = Object.fromEntries(coverLetterRules.map(rule => [rule.label, coverLetterText]));
  for (let coverLetterRule of coverLetterRules)
    (0, _cancellation.checkpoint)(),
      await fillOperation(coverLetterRule, answersByLabel)
}
function withCoverLetterOperation(operationConfig) {
  return {
    ...operationConfig,
    [_enums.FIELD_TYPE.COVER_LETTER]: operationConfig[_enums.FIELD_TYPE.COVER_LETTER] ?? operationConfig[_enums.FIELD_TYPE.TEXT]
  }
}
async function fillPreparedCoverLetterTask({
  task: task,
  coverLetterRules: coverLetterRules = task?.rules,
  coverLetter: coverLetter,
  answer: answer,
  operationConfig: operationConfig,
  updateMissedProgress: updateMissedProgress
}) {
  if (!task || !coverLetterRules?.length) return;
  let coverLetterRequest = task.coverLetterRequest;
  coverLetterRequest
    || task.lateRequestAttempted
    || (task.lateRequestAttempted = true,
      coverLetterRequest = task.startCoverLetterRequest(coverLetter),
      task.coverLetterRequest = coverLetterRequest),
    await fillCoverLetterTask({
      coverLetterRules: coverLetterRules,
      coverLetter: coverLetter,
      coverLetterRequest: coverLetterRequest,
      answer: answer,
      updateMissedProgress: updateMissedProgress,
      operationConfig: withCoverLetterOperation(operationConfig)
    })
}
function decodeHtmlEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(
      /&gt;/gi,
      ">"
    )
    .replace(
      /&quot;/gi,
      '"'
    )
    .replace(
      /&#39;/gi,
      "'"
    )
}
function stripLeadingHeader(text) {
  let lines = text.split("\n").map(line => line.trim()).filter(Boolean),
    salutationIndex = lines.findIndex(line => /^(dear\b|to\b.*hiring manager|i am applying\b|i'?m applying\b)/i.test(line));
  return salutationIndex <= 0 ? lines.join("\n\n") : lines.slice(salutationIndex).join("\n\n")
}
function stripSignature(text) {
  let lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  if (lines.length <= 1) return lines.join("\n\n");
  let lastLine = lines.at(-1) ?? "",
    secondLastLine = lines.at(-2) ?? "",
    isClosingLine = /^(thank you|thanks|sincerely|best|regards|warm regards)\b/i.test(secondLastLine),
    isShortClosing = isClosingLine && !/[.;:!?]$/.test(secondLastLine) && secondLastLine.split(/\s+/).length <= 4,
    isNameLine = /^[A-Za-z][A-Za-z .'-]{1,60}$/.test(lastLine) && !/[.!?]$/.test(lastLine);
  return isShortClosing && isNameLine
    ? lines.slice(0, -2).join("\n\n")
    : isClosingLine && isNameLine ? lines.slice(0, -1).join("\n\n") : lines.join("\n\n")
}
function formatCoverLetterMarkdownAsText(markdown) {
  if (!markdown?.trim()) return "";
  let withoutHtml = decodeHtmlEntities(markdown
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(
        /<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+[A-Za-z_:][A-Za-z0-9_:.-]*(?:\s*=\s*(?:"[^"<>]*"|'[^'<>]*'|[^\s<>]+))?)*\s*\/?>/g,
        ""
      )),
    plainText = withoutHtml
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/\r\n/g, "\n")
      .replace(
        /```[\s\S]*?```/g,
        codeBlock => codeBlock.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "").trim()
      )
      .replace(
        /`([^`]+)`/g,
        "$1"
      )
      .replace(
        /!\[([^\]]*)\]\([^)]+\)/g,
        "$1"
      )
      .replace(
        /\[([^\]]+)\]\([^)]+\)/g,
        "$1"
      )
      .replace(
        /^>\s?/gm,
        ""
      )
      .replace(
        /^#{1,6}\s*/gm,
        ""
      )
      .replace(
        /^\s*[-*+]\s+/gm,
        ""
      )
      .replace(
        /^\s*\d+\.\s+/gm,
        ""
      )
      .replace(
        /\*\*([^*]+)\*\*/g,
        "$1"
      )
      .replace(
        /__([^_]+)__/g,
        "$1"
      )
      .replace(
        /(?<!\*)\*([^*]+)\*(?!\*)/g,
        "$1"
      )
      .replace(
        /(?<!_)_([^_]+)_(?!_)/g,
        "$1"
      )
      .replace(
        /\n{3,}/g,
        "\n\n"
      )
      .trim();
  return stripSignature(stripLeadingHeader(plainText))
}
function applyCoverLetterTextToAnswer(answer, coverLetter, labels = ["Cover Letter"]) {
  let coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
  if (!coverLetterText) return answer;
  let normalizedLabels = new Set(labels.map(label => normalizeLabel(label))),
    matchesCoverLetterLabel = name => !!name && normalizedLabels.has(normalizeLabel(name)),
    hasChanged = false,
    regular = Object.fromEntries(Object.entries(answer.regular ?? {})
      .map(([key, value]) => matchesCoverLetterLabel(key) ? (hasChanged = true, [key, coverLetterText]) : [key, value])),
    fillDataList = answer.fillDataList?.map(fillData => matchesCoverLetterLabel(fillData?.name) ? (hasChanged = true, { ...fillData, value: coverLetterText }) : fillData);
  return hasChanged ? {
    ...answer,
    regular: regular,
    ...fillDataList ? { fillDataList: fillDataList } : {}
  } : answer
}
