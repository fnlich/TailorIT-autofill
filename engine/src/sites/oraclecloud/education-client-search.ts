import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { MAX_CANDIDATES, MAX_SEARCH_ROUNDS } from "../../constants/sites/shared";
function normalizeSearchText(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}
function normalizeCandidates(candidates, searchInput) {
  return candidates.map(candidate => ({
    candidate_key: String(candidate.candidate_key ?? "").trim(),
    value: String(candidate.value ?? "").trim(),
    text: String(candidate.text ?? "").replace(/\s+/g, " ").trim()
  })).filter(candidate => !!candidate.value && !!candidate.text).sort((left, right) => Number(normalizeSearchText(right.text) === normalizeSearchText(searchInput)) - Number(normalizeSearchText(left.text) === normalizeSearchText(searchInput))).slice(0, MAX_CANDIDATES);
}
function buildSearchRound(roundId, searchInput, candidates) {
  return {
    round_id: roundId,
    search_input: searchInput,
    options: candidates.map((candidate, index) => ({
      candidate_key: `candidate-${index + 1}`,
      value: candidate.value,
      text: candidate.text
    }))
  };
}
function cloneStepRequest(request) {
  return "options" in request ? {
    ...request,
    options: request.options.map(option => ({
      ...option
    }))
  } : {
    ...request
  };
}
export async function runOracleEducationClientSearch({
  fieldType,
  originalAnswer,
  deps
}) {
  const actions = [];
  const rounds = [];
  const searchRounds = [];
  let resolveSessionId = "";
  let stepRequest = {
    source: "oraclecloud",
    field_type: fieldType,
    question: getAutofillClientSearchQuestion(fieldType),
    original_answer: originalAnswer.trim()
  };
  const fail = failureReason => ({
    fieldType,
    success: false,
    actions,
    rounds,
    failureReason
  });
  for (;;) {
    let step;
    try {
      step = await deps.requestStep(cloneStepRequest(stepRequest));
    } catch {
      return fail("transport-error");
    }
    actions.push(step.action);
    if (step.action === "REQUEST_SEARCH") {
      let capturedCandidates;
      if (searchRounds.length >= MAX_SEARCH_ROUNDS) return fail("search-limit-exceeded");
      const sessionId = String(step.resolve_session_id ?? "").trim();
      if (!sessionId) return fail("missing-resolve-session");
      if (resolveSessionId && resolveSessionId !== sessionId) return fail("resolve-session-changed");
      resolveSessionId = sessionId;
      const normalizedInput = normalizeSearchText(step.search_input);
      if (!normalizedInput || searchRounds.some(previousRound => normalizeSearchText(previousRound.search_input) === normalizedInput) || searchRounds.some(existingRound => existingRound.round_id === step.round_id)) return fail("repeated-search");
      try {
        capturedCandidates = normalizeCandidates(await deps.captureCandidates(step.search_input), step.search_input);
      } catch {
        return fail("candidate-capture-error");
      }
      const newRound = buildSearchRound(step.round_id, step.search_input, capturedCandidates);
      searchRounds.push(newRound);
      rounds.push({
        searchInput: newRound.search_input,
        candidateCount: newRound.options.length
      });
      stepRequest = ({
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
      const selectedText = step.selected_values[0];
      const matchingCandidates = searchRounds.flatMap(searchRound => searchRound.options.filter(roundOption => roundOption.text === selectedText).map(matchedOption => ({
        candidate: matchedOption,
        searchInput: searchRound.search_input
      })));
      if (matchingCandidates.length !== 1) return fail("ambiguous-selected-text");
      const selectedMatch = matchingCandidates[0];
      try {
        const isCommitted = await deps.commitCandidate({
          value: selectedMatch.candidate.value,
          text: selectedMatch.candidate.text
        }, {
          searchInput: selectedMatch.searchInput
        });
        return isCommitted ? {
          fieldType,
          success: true,
          actions,
          rounds
        } : fail("candidate-not-committed");
      } catch {
        return fail("candidate-commit-error");
      }
    }
    return fail(step.action.toLowerCase());
  }
}
