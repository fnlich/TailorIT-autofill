import { requestClientSearchWithExecution, executionRequest } from "../client-search-execution";
import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
export function classifyKulaEducationField(rule) {
  const input = rule.$input;
  if (input?.tagName !== "INPUT" || !input.closest?.('[data-test-id="education"]')) return null;
  const inputName = input.getAttribute("name") || input.id;
  return /^profile\.education\[\d+\]\.degree$/.test(inputName) ? "degree" : /^profile\.education\[\d+\]\.discipline$/.test(inputName) ? "major" : null;
}
export function getKulaEducationOriginal(answerRecord, fieldType) {
  const answerKeys = fieldType === "degree" ? ["rawDegree", "Raw Degree", "Degree"] : ["rawMajor", "Raw Major", "Discipline", "Study", "Major", "rawDegree", "Raw Degree"];
  for (const key of answerKeys) {
    const values = Array.isArray(answerRecord[key]) ? answerRecord[key] : [answerRecord[key]];
    for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}
const normalizeSearchText = text => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export async function resolveKulaEducationField(input, answerRecord, fieldType, deps) {
  let rounds = 0;
  let hasSearched = false;
  let isInputChanged = false;
  const fail = reason => {
    if (hasSearched && !isInputChanged) deps.clearSearch(input);
    return {
      success: false,
      failureReason: reason,
      rounds
    };
  };
  const originalAnswer = getKulaEducationOriginal(answerRecord, fieldType);
  if (!originalAnswer) return fail("missing-original-answer");
  let request: any = {
    source: "kula",
    field_type: fieldType,
    question: getAutofillClientSearchQuestion(fieldType),
    original_answer: originalAnswer
  };
  let resolveSessionId = "";
  let currentSearchInput = "";
  const seenQueries = new Set();
  const seenRoundIds = new Set();
  let options: any = [];
  try {
    for (let i = 0; i <= 5; i++) {
      checkpoint();
      const execution = await requestClientSearchWithExecution(request, {
        requestStep: deps.requestStep,
        readCurrentCandidates: deps.readCurrentCandidates ? async () => {
          const readResult = await deps.readCurrentCandidates(input, currentSearchInput);
          if (readResult.status === "permanent-error" && input.value !== currentSearchInput) isInputChanged = true;
          return readResult;
        } : undefined
      });
      request = execution.request;
      if ("options" in request) options = request.options;
      const response = execution.response;
      checkpoint();
      if (response.action === "REQUEST_SEARCH") {
        if (rounds === 5) return fail("round-limit");
        if (!response.resolve_session_id?.trim() || resolveSessionId && resolveSessionId !== response.resolve_session_id) return fail("invalid-session");
        const normalizedQuery = normalizeSearchText(response.search_input);
        if (!normalizedQuery || !response.round_id?.trim() || seenQueries.has(normalizedQuery) || seenRoundIds.has(response.round_id)) return fail("repeated-search");
        resolveSessionId = response.resolve_session_id;
        seenQueries.add(normalizedQuery);
        seenRoundIds.add(response.round_id);
        hasSearched = true;
        currentSearchInput = response.search_input;
        const captureResult = await deps.captureCandidates(input, currentSearchInput);
        checkpoint();
        rounds++;
        if (captureResult.status === "failed") return fail("search-failed");
        options = captureResult.candidates.slice(0, 25);
        request = executionRequest(resolveSessionId, response.round_id, {
          ...captureResult,
          candidates: options
        });
      } else {
        if (response.action !== "SELECT_OPTIONS") return fail(response.action === "RETURN_EMPTY" ? "empty" : "retryable-failure");
        if (!rounds || response.selected_values.length !== 1) return fail("invalid-selection");
        const matchedOptions = options.filter(option => option.text === response.selected_values[0]);
        if (matchedOptions.length !== 1) return fail("invalid-selection");
        const selectedOption = matchedOptions[0];
        if (!(await deps.commitCandidate(input, selectedOption))) return fail("commit-failed");
        return {
          success: true,
          selected: selectedOption,
          rounds
        };
      }
    }
    return fail("round-limit");
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) {
      if (hasSearched && !isInputChanged) deps.clearSearch(input);
      throw error;
    }
    return fail("client-search-failed");
  }
}
