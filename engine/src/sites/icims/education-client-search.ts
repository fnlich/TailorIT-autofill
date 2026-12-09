import { FIELD_TYPE } from "../../constants/core-enums";
import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { getIcimsSearchDropdownTrigger, getIcimsSearchDropdownContainer, discardIcimsSearchGeneration } from "./client-search-widget";
import { normalizeIcimsRuleLabel } from "./utils";
import { SCHOOL_LABELS, MAJOR_LABELS, SCHOOL_FIELD_PATTERN } from "../../constants/sites/icims";
function isOtherAnswer(text) {
  const normalized = text.normalize("NFKC").trim().toLowerCase();
  return normalized === "other" || normalized === "others";
}
export function classifyIcimsEducationClientSearchRule(rule) {
  if (rule.type !== FIELD_TYPE.SELECT) return null;
  const select = rule.$input;
  if (!select || select.tagName?.toUpperCase() !== "SELECT" || typeof select.getAttribute !== "function" || select.isConnected === false || select.disabled || select.matches?.(":disabled") || select.getAttribute("disabled") !== null || select.getAttribute("aria-disabled") === "true") return null;
  const normalizedLabel = normalizeIcimsRuleLabel(rule.label).toLowerCase();
  const labelFieldType = SCHOOL_LABELS.has(normalizedLabel) ? "school" : MAJOR_LABELS.has(normalizedLabel) ? "major" : null;
  const selectId = select.getAttribute("id") ?? select.id ?? "";
  const selectName = select.getAttribute("name") ?? select.name ?? "";
  const listAttribute = select.getAttribute("list");
  const looksLikeSchoolField = SCHOOL_FIELD_PATTERN.test(selectId) || SCHOOL_FIELD_PATTERN.test(selectName) || listAttribute === "lists.school";
  const isCanonicalSchoolField = SCHOOL_FIELD_PATTERN.test(selectId) && selectName === selectId && listAttribute === "lists.school";
  if (looksLikeSchoolField && (!isCanonicalSchoolField || labelFieldType === "major")) return null;
  const fieldType = isCanonicalSchoolField ? "school" : labelFieldType;
  if (!fieldType || select.getAttribute("icimsdropdown-enabled") !== "1" || select.getAttribute("icimsdropdown-search") !== "1" || select.getAttribute("icimsdropdown-ajax") !== "1") return null;
  const trigger = getIcimsSearchDropdownTrigger(select);
  if (!trigger) return null;
  const container = getIcimsSearchDropdownContainer(trigger);
  return container?.classList?.contains("dropdown-container") ? fieldType : null;
}
export function getIcimsEducationOriginalAnswer(fieldType, educationRecord) {
  const rawAnswers = fieldType === "school" ? [educationRecord?.rawSchool] : [educationRecord?.rawMajor, educationRecord?.rawDegree];
  for (const rawAnswer of rawAnswers) {
    const answerList = Array.isArray(rawAnswer) ? rawAnswer : [rawAnswer];
    for (const answer of answerList) if (answer != null && String(answer).trim()) {
      const trimmedAnswer = String(answer).trim();
      if (fieldType === "major" && isOtherAnswer(trimmedAnswer)) continue;
      return trimmedAnswer;
    }
  }
  return "";
}
export async function fillIcimsEducationClientSearchField(rule, educationRecord, rowIndex, deps) {
  checkpoint();
  const fieldType = classifyIcimsEducationClientSearchRule(rule);
  if (!fieldType) throw Error("iCIMS Education client search requires an eligible rule");
  const originalAnswer = getIcimsEducationOriginalAnswer(fieldType, educationRecord);
  const initialRequest = {
    source: "icims",
    field_type: fieldType,
    question: getAutofillClientSearchQuestion(fieldType),
    original_answer: originalAnswer
  };
  const actions = [];
  const rounds = [];
  const searchRounds = [];
  let resolveSessionId = null;
  let pendingRoundId = null;
  let pendingOptions = [];
  let currentGeneration = null;
  let currentRoundId = null;
  let heldGeneration = null;
  const releaseHeldGeneration = () => {
    const generationToDiscard = heldGeneration;
    if (generationToDiscard) {
      heldGeneration = null;
      discardGeneration(deps, generationToDiscard);
    }
  };
  const holdGeneration = generation => {
    if (heldGeneration !== generation) {
      releaseHeldGeneration();
      heldGeneration = generation;
    }
  };
  const buildInvalidatedResult = () => ({
    rowIndex,
    fieldType,
    attempted: true,
    success: false,
    actions,
    rounds,
    failureReason: "trusted-invalidation"
  });
  const failWithReason = async failureReason => {
    releaseHeldGeneration();
    checkpoint();
    if (fieldType === "school") {
      const fallbackResult = await fillSchoolOtherFallback({
        rule,
        originalAnswer,
        rowIndex,
        actions,
        rounds,
        failureReason,
        deps
      });
      checkpoint();
      return fallbackResult;
    }
    let isCleared = false;
    try {
      checkpoint();
      isCleared = await deps.clearSelect(rule.$input);
    } catch {
      checkpoint();
      isCleared = false;
    }
    checkpoint();
    return {
      rowIndex,
      fieldType,
      attempted: true,
      success: false,
      actions,
      rounds,
      failureReason: isCleared ? failureReason : `${failureReason};major-not-blank`
    };
  };
  try {
    for (;;) {
      let step;
      checkpoint();
      try {
        const stepRequest = resolveSessionId && pendingRoundId ? {
          resolve_session_id: resolveSessionId,
          round_id: pendingRoundId,
          execution_status: "COMPLETED",
          options: pendingOptions
        } : initialRequest;
        step = await deps.requestStep(stepRequest);
      } catch {
        checkpoint();
        if (currentGeneration?.invalidated) return buildInvalidatedResult();
        return failWithReason("transport-error");
      }
      checkpoint();
      if (currentGeneration?.invalidated) return buildInvalidatedResult();
      actions.push(step.action);
      if (step.action === "REQUEST_SEARCH") {
        let capture;
        if (!step.resolve_session_id) return failWithReason("missing-session-id");
        if (resolveSessionId !== null && step.resolve_session_id !== resolveSessionId) return failWithReason("session-id-changed");
        resolveSessionId = step.resolve_session_id;
        if (searchRounds.length >= 5) return failWithReason("search-limit-exceeded");
        const normalizedSearchInput = normalizeSearchText(step.search_input);
        if (searchRounds.some(previousRound => normalizeSearchText(previousRound.search_input) === normalizedSearchInput)) return failWithReason("repeated-search");
        try {
          checkpoint();
          capture = await deps.captureCandidates(rule.$input, step.search_input);
        } catch {
          checkpoint();
          return failWithReason("candidate-capture-error");
        }
        if (capture.status === "ready" || capture.status === "no-results") holdGeneration(capture.generation);
        checkpoint();
        if (capture.status === "invalidated") return buildInvalidatedResult();
        if (capture.status !== "ready" && capture.status !== "no-results") return failWithReason(`candidate-capture-${capture.status}`);
        if (capture.generation.invalidated) return buildInvalidatedResult();
        const candidates = capture.generation.candidates.slice(0, 25);
        capture.generation.candidates = candidates;
        currentGeneration = capture.generation;
        const searchRound = {
          round_id: step.round_id,
          search_input: step.search_input,
          options: candidates.map((candidate, index) => ({
            candidate_key: `candidate-${index + 1}`,
            value: candidate.value,
            text: candidate.text
          }))
        };
        currentRoundId = searchRound.round_id;
        pendingRoundId = searchRound.round_id;
        pendingOptions = searchRound.options;
        searchRounds.push(searchRound);
        rounds.push({
          searchInput: searchRound.search_input,
          candidateCount: searchRound.options.length
        });
        continue;
      }
      if (step.action === "SELECT_OPTIONS" || step.action === "SELECT_OPTION") {
        let commitGeneration;
        const isCandidateKeySelection = step.action === "SELECT_OPTION";
        const selectedText = step.action === "SELECT_OPTIONS" ? step.selected_values[0] : null;
        const matchingOptions = selectedText === null ? [] : searchRounds.flatMap(round => round.options.filter(option => option.text === selectedText));
        if (matchingOptions.length > 0 && new Set(matchingOptions.map(option => option.value)).size !== 1) return failWithReason("ambiguous-selected-text");
        const selectedRound = isCandidateKeySelection ? searchRounds.find(round => round.round_id === step.round_id) : [...searchRounds].reverse().find(round => round.options.some(option => option.text === selectedText));
        const selectedOption = isCandidateKeySelection ? selectedRound?.options.find(option => option.candidate_key === step.candidate_key) : selectedRound?.options.find(option => option.text === selectedText);
        if (!selectedRound || !selectedOption) return failWithReason("missing-current-candidate");
        if (currentRoundId === selectedRound.round_id) {
          if (!currentGeneration?.candidates.some(candidate => isSameCandidate(candidate, selectedOption))) return failWithReason("missing-current-candidate");
          commitGeneration = currentGeneration;
        } else {
          let recapture;
          try {
            checkpoint();
            recapture = await deps.captureCandidates(rule.$input, selectedRound.search_input);
          } catch {
            checkpoint();
            return failWithReason("selected-candidate-recapture-error");
          }
          if (recapture.status === "ready" || recapture.status === "no-results") holdGeneration(recapture.generation);
          checkpoint();
          if (recapture.status === "invalidated") return buildInvalidatedResult();
          if (recapture.status !== "ready" && recapture.status !== "no-results") return failWithReason(`selected-candidate-recapture-${recapture.status}`);
          if (recapture.generation.invalidated) return buildInvalidatedResult();
          if (!recapture.generation.candidates.some(candidate => isSameCandidate(candidate, selectedOption))) return failWithReason("missing-current-candidate");
          currentGeneration = commitGeneration = recapture.generation;
          currentRoundId = selectedRound.round_id;
        }
        let isCommitted = false;
        try {
          checkpoint();
          isCommitted = await deps.commitCandidate(commitGeneration, {
            value: selectedOption.value,
            text: selectedOption.text
          });
        } catch {
          checkpoint();
          isCommitted = false;
        }
        checkpoint();
        if (!isCommitted) {
          if (commitGeneration.invalidated) return buildInvalidatedResult();
          releaseHeldGeneration();
          return failWithReason("candidate-commit-failed");
        }
        releaseHeldGeneration();
        return {
          rowIndex,
          fieldType,
          attempted: true,
          success: true,
          actions,
          rounds,
          selected: selectedOption
        };
      }
      if (step.action === "RETURN_EMPTY") return failWithReason("return-empty");
      return failWithReason("retryable-failure");
    }
  } finally {
    releaseHeldGeneration();
  }
}
function isSameCandidate(candidate, option) {
  return candidate.value === option.value && candidate.text === option.text;
}
function discardGeneration(deps, generation) {
  const discard = deps.discardGeneration ?? discardIcimsSearchGeneration;
  discard(generation);
}
async function fillSchoolOtherFallback({
  rule,
  originalAnswer,
  rowIndex,
  actions,
  rounds,
  failureReason,
  deps
}) {
  let otherCapture;
  let companionInput;
  const buildFailure = schoolFailure => ({
    rowIndex,
    fieldType: "school",
    attempted: true,
    success: false,
    actions,
    rounds,
    failureReason: `${failureReason};school-${schoolFailure}`
  });
  const buildInvalidatedResult = () => ({
    rowIndex,
    fieldType: "school",
    attempted: true,
    success: false,
    actions,
    rounds,
    failureReason: "trusted-invalidation"
  });
  try {
    checkpoint();
    otherCapture = await deps.captureCandidates(rule.$input, "Other");
  } catch {
    checkpoint();
    return buildFailure("other-capture-error");
  }
  checkpoint();
  if (otherCapture.status === "invalidated") return buildInvalidatedResult();
  if (otherCapture.status !== "ready" && otherCapture.status !== "no-results") return buildFailure(`other-capture-${otherCapture.status}`);
  if (otherCapture.generation.invalidated) return buildInvalidatedResult();
  const otherCandidates = otherCapture.generation.candidates.filter(candidate => normalizeSearchText(candidate.text) === "other");
  if (otherCandidates.length === 0) {
    discardGeneration(deps, otherCapture.generation);
    return buildFailure("other-missing");
  }
  if (otherCandidates.length > 1) {
    discardGeneration(deps, otherCapture.generation);
    return buildFailure("other-ambiguous");
  }
  let isCommitted = false;
  try {
    checkpoint();
    isCommitted = await deps.commitCandidate(otherCapture.generation, otherCandidates[0]);
  } catch {
    checkpoint();
    isCommitted = false;
  }
  checkpoint();
  if (!isCommitted && otherCapture.generation.invalidated) return buildInvalidatedResult();
  discardGeneration(deps, otherCapture.generation);
  if (!isCommitted) return buildFailure("other-commit-failed");
  try {
    checkpoint();
    companionInput = deps.resolveSchoolCompanionInput(rule.$input);
  } catch {
    checkpoint();
    return buildFailure("companion-resolve-error");
  }
  checkpoint();
  if (!companionInput) return buildFailure("companion-missing");
  try {
    checkpoint();
    await deps.fillCompanionInput(companionInput, originalAnswer);
  } catch {
    checkpoint();
    return buildFailure("companion-fill-error");
  }
  return (checkpoint(), await waitForCompanionCommitted(rule.$input, deps.resolveSchoolCompanionInput, originalAnswer)) ? {
    rowIndex,
    fieldType: "school",
    attempted: true,
    success: true,
    actions,
    rounds
  } : buildFailure("companion-not-committed");
}
async function waitForCompanionCommitted(select, resolveCompanionInput, expectedValue) {
  const normalizedExpected = normalizeSearchText(expectedValue);
  const deadline = Date.now() + 500;
  let lastInput = null;
  let stableSince = null;
  while (Date.now() <= deadline) {
    checkpoint();
    const now = Date.now();
    let companionInput = null;
    try {
      companionInput = resolveCompanionInput(select);
    } catch {
      companionInput = null;
    }
    if (companionInput !== lastInput) {
      lastInput = companionInput;
      stableSince = null;
    }
    if (companionInput && companionInput.isConnected !== false && normalizeSearchText(companionInput.value) === normalizedExpected) {
      stableSince ??= now;
      if (now - stableSince >= 50) return true;
    } else stableSince = null;
    await cancellableDelay(10);
  }
  return false;
}
function normalizeSearchText(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
}
