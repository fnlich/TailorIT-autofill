var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "classifyAvatureEducationClientSearchField",
    () => classifyAvatureEducationClientSearchField
  ),
  parcelHelpers.export(
    exports,
    "isAvatureInstitutionProgramRule",
    () => isAvatureInstitutionProgramRule
  ),
  parcelHelpers.export(
    exports,
    "getAvatureInstitutionOriginalAnswer",
    () => getAvatureInstitutionOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "resolveAvatureInstitutionClientSearch",
    () => resolveAvatureInstitutionClientSearch
  );
var _autofillClientSearch = require("~api/autofill-client-search"),
  _enums = require("~core/enums");
let MAX_CLIENT_SEARCH_ROUNDS = 5,
  normalizeLabelText = text => String(text ?? "").replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/").trim().toLowerCase(),
  MAJOR_LABEL_REGEX = /\b(?:major|speciali[sz]ation|field of study|area of study|discipline)\b/i,
  SCHOOL_LABEL_REGEX = /\b(?:institution|program|school|university|college)\b/i,
  MINOR_LABEL_REGEX = /\bminor\b/i;
function getRuleLabelText(rule) {
  let input = rule.$input,
    ariaLabel = input?.getAttribute?.("aria-label") || "",
    labelText = rule.$label?.textContent || "";
  return normalizeLabelText([rule.label, ariaLabel, labelText].join(" "))
}
function isAvatureAutocompleteSelectRule(rule) {
  let input = rule.$input;
  if (!input || "select" !== String(input.tagName || "").toLowerCase()) return false;
  let classNames = new Set, ancestor = input;
  for (let depth = 0; ancestor && depth < 4; depth++, ancestor = ancestor.parentElement)
    String(ancestor.className || "")
      .split(/\s+/)
      .filter(Boolean)
      .forEach(className => classNames.add(className));
  let isCheckBoxListAutocomplete = classNames.has("CheckBoxListFormField") && classNames.has("AutoCompleteField");
  return classNames.has("AutoCompleteField")
    && (classNames.has("AutocompleteSelectFieldChildHtmlElement") || isCheckBoxListAutocomplete)
    && (classNames.has("select2-hidden-accessible") || input.hasAttribute?.("data-select2-id") === true)
}
function classifyAvatureEducationClientSearchField(rule) {
  if (!isAvatureAutocompleteSelectRule(rule)) return null;
  let labelText = getRuleLabelText(rule);
  if (MINOR_LABEL_REGEX.test(labelText)) return null;
  if (MAJOR_LABEL_REGEX.test(labelText)) return "major";
  if (SCHOOL_LABEL_REGEX.test(labelText)) return "school";
  let input = rule.$input,
    inputClassName = String(input.className || ""),
    isMultiSelect = rule.type === _enums.FIELD_TYPE.MULTI_SELECT
      || true === input.multiple
      || inputClassName.split(/\s+/).includes("CheckBoxListFormField");
  return isMultiSelect ? "major" : null
}
function classifyEducationLabel(label) {
  let normalizedLabel = normalizeLabelText(label);
  return MINOR_LABEL_REGEX.test(normalizedLabel)
    ? null
    : MAJOR_LABEL_REGEX.test(normalizedLabel) ? "major" : SCHOOL_LABEL_REGEX.test(normalizedLabel) ? "school" : null
}
function isAvatureInstitutionProgramRule(rule) {
  return null !== classifyAvatureEducationClientSearchField(rule)
}
function getAvatureInstitutionOriginalAnswer(educationAnswer, label = "Institution/Program", fieldType) {
  let isMajor = "major" === (fieldType || classifyEducationLabel(label)),
    answerKeys = isMajor
      ? ["rawMajor", "rawDegree"]
      : [
        "rawSchool", "Institution/Program", "Institution", "School", "School Name", "University/School",
        "University"
      ];
  for (let answerKey of answerKeys) {
    let answerValues = Array.isArray(educationAnswer[answerKey]) ? educationAnswer[answerKey] : [educationAnswer[answerKey]];
    for (let answerValue of answerValues) {
      if ("string" != typeof answerValue) continue;
      let trimmedAnswer = answerValue.trim();
      if (trimmedAnswer) return trimmedAnswer
    }
  }
  return ""
}
let normalizeSearchInput = text => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
function getSingleSelectedValue(selectedValues) {
  if (1 !== selectedValues.length) return null;
  let selectedValue = selectedValues[0];
  return "string" == typeof selectedValue && selectedValue.trim() ? selectedValue : null
}
function findExactCandidate(candidates, text) {
  let matchingCandidates = candidates.filter(candidate => candidate.text === text);
  return 0 === matchingCandidates.length || 1 !== new Set(matchingCandidates.map(candidate => candidate.value)).size
    ? null
    : matchingCandidates[0]
}
function isNonEmptyString(value) {
  return "string" == typeof value && value.trim().length > 0
}
async function resolveAvatureInstitutionClientSearch(rule, educationAnswer, label, adapter, fieldType) {
  let resolvedFieldType = fieldType || classifyEducationLabel(label) || "school",
    originalAnswer = getAvatureInstitutionOriginalAnswer(educationAnswer, label, resolvedFieldType),
    rounds = [],
    closeCandidates = () => adapter.closeCandidates?.(rule),
    resolveSessionId = null,
    lastRound = null;
  if (!originalAnswer) return { success: false, rounds: rounds, failureReason: "missing-original-answer" };
  try {
    for (let roundIndex = 0; roundIndex < MAX_CLIENT_SEARCH_ROUNDS; roundIndex += 1) {
      let requestPayload = lastRound
          ? {
            resolve_session_id: resolveSessionId,
            round_id: lastRound.round_id,
            execution_status: "COMPLETED",
            options: lastRound.options
          }
          : {
            source: "avature",
            field_type: resolvedFieldType,
            question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)(resolvedFieldType),
            original_answer: originalAnswer
          },
        step = await adapter.requestStep(requestPayload);
      if ("REQUEST_SEARCH" === step.action) {
        if (!isNonEmptyString(step.resolve_session_id))
          return closeCandidates(),
            { success: false, rounds: rounds, failureReason: "missing-resolve-session-id" };
        if (null !== resolveSessionId && step.resolve_session_id !== resolveSessionId)
          return closeCandidates(),
            { success: false, rounds: rounds, failureReason: "changed-resolve-session-id" };
        resolveSessionId = step.resolve_session_id;
        let normalizedSearchInput = normalizeSearchInput(step.search_input);
        if (!normalizedSearchInput
          || !step.round_id.trim()
          || rounds.some(round => normalizeSearchInput(round.search_input) === normalizedSearchInput || round.round_id === step.round_id))
          return closeCandidates(),
            { success: false, rounds: rounds, failureReason: "repeated-search" };
        let searchResult = await adapter.captureCandidates(rule, step.search_input, true);
        if ("failed" === searchResult.status) return closeCandidates(),
          { success: false, rounds: rounds, failureReason: "search-failed" };
        lastRound = {
          round_id: step.round_id,
          search_input: step.search_input,
          options: searchResult.candidates.slice(0, 25)
        },
          rounds.push(lastRound);
        continue
      }
      if ("SELECT_OPTIONS" === step.action) {
        let selectedValue = getSingleSelectedValue(step.selected_values);
        if (!selectedValue) return closeCandidates(),
          { success: false, rounds: rounds, failureReason: "invalid-selection" };
        let selectionResult = await adapter.captureCandidates(rule, selectedValue, true);
        if ("failed" === selectionResult.status)
          return closeCandidates(),
            { success: false, rounds: rounds, failureReason: "selection-search-failed" };
        let selectedCandidate = findExactCandidate(selectionResult.candidates, selectedValue);
        if (!selectedCandidate) return closeCandidates(),
          { success: false, rounds: rounds, failureReason: "invalid-selection" };
        let isCommitted = await adapter.commitCandidate(rule, selectedCandidate, selectedValue);
        if (!isCommitted) return closeCandidates(),
          {
            success: false,
            rounds: rounds,
            selected: selectedCandidate,
            failureReason: "exact-commit-failed"
          };
        return { success: true, rounds: rounds, selected: selectedCandidate }
      }
      return closeCandidates(),
        {
          success: false,
          rounds: rounds,
          failureReason: "RETURN_EMPTY" === step.action ? "empty" : "retryable-failure"
        }
    }
    return closeCandidates(),
      { success: false, rounds: rounds, failureReason: "round-limit" }
  } catch {
    return closeCandidates(),
      { success: false, rounds: rounds, failureReason: "client-search-failed" }
  }
}
