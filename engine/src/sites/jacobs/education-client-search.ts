import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { MAX_CANDIDATES, MAX_SEARCH_ROUNDS } from "../../constants/sites/shared";
export function getJacobsEducationClientSearchFieldType(select) {
  if (!select || String(select.tagName || "").toLowerCase() !== "select" || !select.classList.contains("AutoCompleteField") || !select.classList.contains("select2-hidden-accessible")) return null;
  const schemaFieldId = select.closest(".fieldSpec")?.getAttribute("data-schema-field-id");
  return schemaFieldId === "2021" ? "school" : schemaFieldId === "2106" ? "major" : null;
}
function pickFirstString(answer, keys) {
  for (const key of keys) {
    const values = Array.isArray(answer[key]) ? answer[key] : [answer[key]];
    for (const value of values) {
      if (typeof value !== "string") continue;
      const trimmedValue = value.trim();
      if (trimmedValue) return trimmedValue;
    }
  }
  return "";
}
export function getJacobsEducationClientSearchOriginalAnswer(answer, fieldType) {
  return pickFirstString(answer, fieldType === "school" ? ["rawSchool", "College/university name"] : ["rawMajor", "rawDegree"]);
}
function normalizeSearchInput(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}
function normalizeCandidates(candidates) {
  const seenKeys = new Set();
  const normalizedCandidates = [];
  for (const candidate of candidates) {
    const candidateKey = String(candidate.candidate_key ?? "").trim();
    const value = String(candidate.value ?? "").trim();
    const text = String(candidate.text ?? "").replace(/\s+/g, " ").trim();
    if (!(!candidateKey || !value || !text || seenKeys.has(candidateKey)) && (seenKeys.add(candidateKey), normalizedCandidates.push({
      candidate_key: candidateKey,
      value,
      text
    }), normalizedCandidates.length === MAX_CANDIDATES)) break;
  }
  return normalizedCandidates;
}
function findSelectedOption(rounds, selectedValues) {
  if (selectedValues.length !== 1) return null;
  const selectedText = String(selectedValues[0] ?? "").trim();
  if (!selectedText) return null;
  const matchingOptions = rounds.flatMap(round => round.options.filter(option => option.text === selectedText));
  return matchingOptions.length !== 1 ? null : matchingOptions[0];
}
export async function resolveJacobsEducationClientSearch(selectElement, answer, fieldType, searchClient) {
  const originalAnswer = getJacobsEducationClientSearchOriginalAnswer(answer, fieldType);
  const rounds = [];
  if (!originalAnswer) return {
    success: false,
    rounds,
    failureReason: "missing-original-answer"
  };
  let resolveSessionId = "";
  let request = {
    source: "jacobs",
    field_type: fieldType,
    question: getAutofillClientSearchQuestion(fieldType),
    original_answer: originalAnswer
  };
  for (let attempt = 0; attempt <= MAX_SEARCH_ROUNDS; attempt += 1) {
    let step;
    try {
      step = await searchClient.requestStep(request);
    } catch {
      return {
        success: false,
        rounds,
        failureReason: "transport-error"
      };
    }
    if (step.action === "REQUEST_SEARCH") {
      let captureResult;
      if (rounds.length >= MAX_SEARCH_ROUNDS) return {
        success: false,
        rounds,
        failureReason: "round-limit"
      };
      const sessionId = step.resolve_session_id.trim();
      const searchInput = step.search_input.trim();
      const normalizedSearchInput = normalizeSearchInput(searchInput);
      if (!sessionId || !step.round_id.trim() || !normalizedSearchInput || resolveSessionId && resolveSessionId !== sessionId || rounds.some(previousRound => previousRound.round_id === step.round_id || normalizeSearchInput(previousRound.search_input) === normalizedSearchInput)) return {
        success: false,
        rounds,
        failureReason: "invalid-search-round"
      };
      try {
        captureResult = await searchClient.captureCandidates(selectElement, searchInput);
      } catch {
        return {
          success: false,
          rounds,
          failureReason: "candidate-capture-error"
        };
      }
      if (captureResult.status === "failed") return {
        success: false,
        rounds,
        failureReason: "candidate-capture-error"
      };
      resolveSessionId = sessionId;
      const options = normalizeCandidates(captureResult.candidates);
      const newRound = {
        round_id: step.round_id,
        search_input: searchInput,
        options
      };
      rounds.push(newRound);
      request = ({
        resolve_session_id: resolveSessionId,
        round_id: newRound.round_id,
        execution_status: "COMPLETED",
        options: newRound.options.map(option => ({
          ...option
        }))
      } as any);
      continue;
    }
    if (step.action === "SELECT_OPTIONS") {
      const selectedOption = findSelectedOption(rounds, step.selected_values);
      if (!selectedOption) return {
        success: false,
        rounds,
        failureReason: "invalid-selection"
      };
      try {
        const isCommitted = await searchClient.commitCandidate(selectElement, selectedOption, selectedOption.text);
        return isCommitted ? {
          success: true,
          rounds,
          selected: selectedOption
        } : {
          success: false,
          rounds,
          failureReason: "exact-commit-failed"
        };
      } catch {
        return {
          success: false,
          rounds,
          failureReason: "candidate-commit-error"
        };
      }
    }
    return {
      success: false,
      rounds,
      failureReason: step.action === "RETURN_EMPTY" ? "return-empty" : "retryable-failure"
    };
  }
  return {
    success: false,
    rounds,
    failureReason: "round-limit"
  };
}
