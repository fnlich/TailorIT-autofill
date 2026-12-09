import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { FIELD_TYPE } from "../../constants/core-enums";
import { MAX_CLIENT_SEARCH_ROUNDS, MAJOR_LABEL_REGEX, SCHOOL_LABEL_REGEX, MINOR_LABEL_REGEX } from "../../constants/sites/avature";
const normalizeLabelText = text => String(text ?? "").replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/").trim().toLowerCase();
function getRuleLabelText(rule) {
  const input = rule.$input;
  const ariaLabel = input?.getAttribute?.("aria-label") || "";
  const labelText = rule.$label?.textContent || "";
  return normalizeLabelText([rule.label, ariaLabel, labelText].join(" "));
}
function isAvatureAutocompleteSelectRule(rule) {
  const input = rule.$input;
  if (!input || String(input.tagName || "").toLowerCase() !== "select") return false;
  const classNames = new Set();
  let ancestor = input;
  for (let depth = 0; ancestor && depth < 4; depth++, ancestor = ancestor.parentElement) String(ancestor.className || "").split(/\s+/).filter(Boolean).forEach(className => classNames.add(className));
  const isCheckBoxListAutocomplete = classNames.has("CheckBoxListFormField") && classNames.has("AutoCompleteField");
  return classNames.has("AutoCompleteField") && (classNames.has("AutocompleteSelectFieldChildHtmlElement") || isCheckBoxListAutocomplete) && (classNames.has("select2-hidden-accessible") || input.hasAttribute?.("data-select2-id") === true);
}
export function classifyAvatureEducationClientSearchField(rule) {
  if (!isAvatureAutocompleteSelectRule(rule)) return null;
  const labelText = getRuleLabelText(rule);
  if (MINOR_LABEL_REGEX.test(labelText)) return null;
  if (MAJOR_LABEL_REGEX.test(labelText)) return "major";
  if (SCHOOL_LABEL_REGEX.test(labelText)) return "school";
  const input = rule.$input;
  const inputClassName = String(input.className || "");
  const isMultiSelect = rule.type === FIELD_TYPE.MULTI_SELECT || input.multiple === true || inputClassName.split(/\s+/).includes("CheckBoxListFormField");
  return isMultiSelect ? "major" : null;
}
function classifyEducationLabel(label) {
  const normalizedLabel = normalizeLabelText(label);
  return MINOR_LABEL_REGEX.test(normalizedLabel) ? null : MAJOR_LABEL_REGEX.test(normalizedLabel) ? "major" : SCHOOL_LABEL_REGEX.test(normalizedLabel) ? "school" : null;
}
export function isAvatureInstitutionProgramRule(rule) {
  return classifyAvatureEducationClientSearchField(rule) !== null;
}
export function getAvatureInstitutionOriginalAnswer(educationAnswer, label = "Institution/Program", fieldType) {
  const isMajor = (fieldType || classifyEducationLabel(label)) === "major";
  const answerKeys = isMajor ? ["rawMajor", "rawDegree"] : ["rawSchool", "Institution/Program", "Institution", "School", "School Name", "University/School", "University"];
  for (const answerKey of answerKeys) {
    const answerValues = Array.isArray(educationAnswer[answerKey]) ? educationAnswer[answerKey] : [educationAnswer[answerKey]];
    for (const answerValue of answerValues) {
      if (typeof answerValue !== "string") continue;
      const trimmedAnswer = answerValue.trim();
      if (trimmedAnswer) return trimmedAnswer;
    }
  }
  return "";
}
const normalizeSearchInput = text => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
function getSingleSelectedValue(selectedValues) {
  if (selectedValues.length !== 1) return null;
  const selectedValue = selectedValues[0];
  return typeof selectedValue === "string" && selectedValue.trim() ? selectedValue : null;
}
function findExactCandidate(candidates, text) {
  const matchingCandidates = candidates.filter(candidate => candidate.text === text);
  return matchingCandidates.length === 0 || new Set(matchingCandidates.map(candidate => candidate.value)).size !== 1 ? null : matchingCandidates[0];
}
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
export async function resolveAvatureInstitutionClientSearch(rule, educationAnswer, label, adapter, fieldType) {
  const resolvedFieldType = fieldType || classifyEducationLabel(label) || "school";
  const originalAnswer = getAvatureInstitutionOriginalAnswer(educationAnswer, label, resolvedFieldType);
  const rounds = [];
  const closeCandidates = () => adapter.closeCandidates?.(rule);
  let resolveSessionId = null;
  let lastRound = null;
  if (!originalAnswer) return {
    success: false,
    rounds,
    failureReason: "missing-original-answer"
  };
  try {
    for (let roundIndex = 0; roundIndex < MAX_CLIENT_SEARCH_ROUNDS; roundIndex += 1) {
      const requestPayload = lastRound ? {
        resolve_session_id: resolveSessionId,
        round_id: lastRound.round_id,
        execution_status: "COMPLETED",
        options: lastRound.options
      } : {
        source: "avature",
        field_type: resolvedFieldType,
        question: getAutofillClientSearchQuestion(resolvedFieldType),
        original_answer: originalAnswer
      };
      const step = await adapter.requestStep(requestPayload);
      if (step.action === "REQUEST_SEARCH") {
        if (!isNonEmptyString(step.resolve_session_id)) {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "missing-resolve-session-id"
          };
        }
        if (resolveSessionId !== null && step.resolve_session_id !== resolveSessionId) {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "changed-resolve-session-id"
          };
        }
        resolveSessionId = step.resolve_session_id;
        const normalizedSearchInput = normalizeSearchInput(step.search_input);
        if (!normalizedSearchInput || !step.round_id.trim() || rounds.some(round => normalizeSearchInput(round.search_input) === normalizedSearchInput || round.round_id === step.round_id)) {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "repeated-search"
          };
        }
        const searchResult = await adapter.captureCandidates(rule, step.search_input, true);
        if (searchResult.status === "failed") {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "search-failed"
          };
        }
        lastRound = {
          round_id: step.round_id,
          search_input: step.search_input,
          options: searchResult.candidates.slice(0, 25)
        };
        rounds.push(lastRound);
        continue;
      }
      if (step.action === "SELECT_OPTIONS") {
        const selectedValue = getSingleSelectedValue(step.selected_values);
        if (!selectedValue) {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "invalid-selection"
          };
        }
        const selectionResult = await adapter.captureCandidates(rule, selectedValue, true);
        if (selectionResult.status === "failed") {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "selection-search-failed"
          };
        }
        const selectedCandidate = findExactCandidate(selectionResult.candidates, selectedValue);
        if (!selectedCandidate) {
          closeCandidates();
          return {
            success: false,
            rounds,
            failureReason: "invalid-selection"
          };
        }
        const isCommitted = await adapter.commitCandidate(rule, selectedCandidate, selectedValue);
        if (!isCommitted) {
          closeCandidates();
          return {
            success: false,
            rounds,
            selected: selectedCandidate,
            failureReason: "exact-commit-failed"
          };
        }
        return {
          success: true,
          rounds,
          selected: selectedCandidate
        };
      }
      closeCandidates();
      return {
        success: false,
        rounds,
        failureReason: step.action === "RETURN_EMPTY" ? "empty" : "retryable-failure"
      };
    }
    closeCandidates();
    return {
      success: false,
      rounds,
      failureReason: "round-limit"
    };
  } catch {
    closeCandidates();
    return {
      success: false,
      rounds,
      failureReason: "client-search-failed"
    };
  }
}
