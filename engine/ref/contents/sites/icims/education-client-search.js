var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "classifyIcimsEducationClientSearchRule",
    () => classifyIcimsEducationClientSearchRule
  ),
  parcelHelpers.export(
    exports,
    "getIcimsEducationOriginalAnswer",
    () => getIcimsEducationOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "fillIcimsEducationClientSearchField",
    () => fillIcimsEducationClientSearchField
  );
var _enums = require("~core/enums"),
  _autofillClientSearch = require("~api/autofill-client-search"),
  _cancellation = require("~contents/methods/cancellation"),
  _clientSearchWidget = require("./client-search-widget"),
  _utils = require("./utils");
function isOtherAnswer(text) {
  let normalized = text.normalize("NFKC").trim().toLowerCase();
  return "other" === normalized || "others" === normalized
}
function classifyIcimsEducationClientSearchRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT) return null;
  let select = rule.$input;
  if (!select
    || select.tagName?.toUpperCase() !== "SELECT"
    || "function" != typeof select.getAttribute
    || false === select.isConnected
    || select.disabled
    || select.matches?.(":disabled")
    || null !== select.getAttribute("disabled")
    || "true" === select.getAttribute("aria-disabled"))
    return null;
  let normalizedLabel = (0, _utils.normalizeIcimsRuleLabel)(rule.label).toLowerCase(),
    labelFieldType = SCHOOL_LABELS.has(normalizedLabel) ? "school" : MAJOR_LABELS.has(normalizedLabel) ? "major" : null,
    selectId = select.getAttribute("id") ?? select.id ?? "",
    selectName = select.getAttribute("name") ?? select.name ?? "",
    listAttribute = select.getAttribute("list"),
    schoolFieldPattern = /^(?:-?[1-9]\d*_)?CandProfileFields\.School$/,
    looksLikeSchoolField = schoolFieldPattern.test(selectId) || schoolFieldPattern.test(selectName) || "lists.school" === listAttribute,
    isCanonicalSchoolField = schoolFieldPattern.test(selectId) && selectName === selectId && "lists.school" === listAttribute;
  if (looksLikeSchoolField && (!isCanonicalSchoolField || "major" === labelFieldType)) return null;
  let fieldType = isCanonicalSchoolField ? "school" : labelFieldType;
  if (!fieldType
    || "1" !== select.getAttribute("icimsdropdown-enabled")
    || "1" !== select.getAttribute("icimsdropdown-search")
    || "1" !== select.getAttribute("icimsdropdown-ajax"))
    return null;
  let trigger = (0, _clientSearchWidget.getIcimsSearchDropdownTrigger)(select);
  if (!trigger) return null;
  let container = (0, _clientSearchWidget.getIcimsSearchDropdownContainer)(trigger);
  return container?.classList?.contains("dropdown-container") ? fieldType : null
}
function getIcimsEducationOriginalAnswer(fieldType, educationRecord) {
  let rawAnswers = "school" === fieldType ? [educationRecord?.rawSchool] : [educationRecord?.rawMajor, educationRecord?.rawDegree];
  for (let rawAnswer of rawAnswers) {
    let answerList = Array.isArray(rawAnswer) ? rawAnswer : [rawAnswer];
    for (let answer of answerList)
      if (null != answer && String(answer).trim()) {
        let trimmedAnswer = String(answer).trim();
        if ("major" === fieldType && isOtherAnswer(trimmedAnswer)) continue;
        return trimmedAnswer
      }
  }
  return ""
}
async function fillIcimsEducationClientSearchField(rule, educationRecord, rowIndex, deps) {
  (0, _cancellation.checkpoint)();
  let fieldType = classifyIcimsEducationClientSearchRule(rule);
  if (!fieldType) throw Error("iCIMS Education client search requires an eligible rule");
  let originalAnswer = getIcimsEducationOriginalAnswer(fieldType, educationRecord),
    initialRequest = {
      source: "icims",
      field_type: fieldType,
      question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)(fieldType),
      original_answer: originalAnswer
    },
    actions = [],
    rounds = [],
    searchRounds = [],
    resolveSessionId = null,
    pendingRoundId = null,
    pendingOptions = [],
    currentGeneration = null,
    currentRoundId = null,
    heldGeneration = null,
    releaseHeldGeneration = () => {
      let generationToDiscard = heldGeneration;
      generationToDiscard && (heldGeneration = null,
        discardGeneration(deps, generationToDiscard))
    },
    holdGeneration = generation => {
      heldGeneration !== generation && (releaseHeldGeneration(), heldGeneration = generation)
    },
    buildInvalidatedResult = () => ({
      rowIndex: rowIndex,
      fieldType: fieldType,
      attempted: true,
      success: false,
      actions: actions,
      rounds: rounds,
      failureReason: "trusted-invalidation"
    }),
    failWithReason = async failureReason => {
      if (releaseHeldGeneration(),
        (0, _cancellation.checkpoint)(),
        "school" === fieldType) {
        let fallbackResult = await fillSchoolOtherFallback({
          rule: rule,
          originalAnswer: originalAnswer,
          rowIndex: rowIndex,
          actions: actions,
          rounds: rounds,
          failureReason: failureReason,
          deps: deps
        });
        return (0, _cancellation.checkpoint)(), fallbackResult
      }
      let isCleared = false;
      try {
        (0, _cancellation.checkpoint)(),
          isCleared = await deps.clearSelect(rule.$input)
      } catch {
        (0, _cancellation.checkpoint)(), isCleared = false
      }
      return (0, _cancellation.checkpoint)(),
        {
          rowIndex: rowIndex,
          fieldType: fieldType,
          attempted: true,
          success: false,
          actions: actions,
          rounds: rounds,
          failureReason: isCleared ? failureReason : `${failureReason};major-not-blank`
        }
    };
  try {
    for (;;) {
      let step;
      (0, _cancellation.checkpoint)();
      try {
        let stepRequest = resolveSessionId && pendingRoundId
          ? {
            resolve_session_id: resolveSessionId,
            round_id: pendingRoundId,
            execution_status: "COMPLETED",
            options: pendingOptions
          }
          : initialRequest;
        step = await deps.requestStep(stepRequest)
      } catch {
        if ((0, _cancellation.checkpoint)(),
          currentGeneration?.invalidated) return buildInvalidatedResult();
        return failWithReason("transport-error")
      }
      if ((0, _cancellation.checkpoint)(),
        currentGeneration?.invalidated) return buildInvalidatedResult();
      if (actions.push(step.action), "REQUEST_SEARCH" === step.action) {
        let capture;
        if (!step.resolve_session_id) return failWithReason("missing-session-id");
        if (null !== resolveSessionId && step.resolve_session_id !== resolveSessionId) return failWithReason("session-id-changed");
        if (resolveSessionId = step.resolve_session_id,
          searchRounds.length >= 5) return failWithReason("search-limit-exceeded");
        let normalizedSearchInput = normalizeSearchText(step.search_input);
        if (searchRounds.some(previousRound => normalizeSearchText(previousRound.search_input) === normalizedSearchInput)) return failWithReason("repeated-search");
        try {
          (0, _cancellation.checkpoint)(),
            capture = await deps.captureCandidates(rule.$input, step.search_input)
        } catch {
          return (0, _cancellation.checkpoint)(),
            failWithReason("candidate-capture-error")
        }
        if (("ready" === capture.status || "no-results" === capture.status) && holdGeneration(capture.generation),
          (0, _cancellation.checkpoint)(),
          "invalidated" === capture.status)
          return buildInvalidatedResult();
        if ("ready" !== capture.status && "no-results" !== capture.status) return failWithReason(`candidate-capture-${capture.status}`);
        if (capture.generation.invalidated) return buildInvalidatedResult();
        let candidates = capture.generation.candidates.slice(0, 25);
        capture.generation.candidates = candidates,
          currentGeneration = capture.generation;
        let searchRound = {
          round_id: step.round_id,
          search_input: step.search_input,
          options: candidates.map((candidate, index) => ({
            candidate_key: `candidate-${index + 1}`,
            value: candidate.value,
            text: candidate.text
          }))
        };
        currentRoundId = searchRound.round_id,
          pendingRoundId = searchRound.round_id,
          pendingOptions = searchRound.options,
          searchRounds.push(searchRound),
          rounds.push({
            searchInput: searchRound.search_input,
            candidateCount: searchRound.options.length
          });
        continue
      }
      if ("SELECT_OPTIONS" === step.action || "SELECT_OPTION" === step.action) {
        let commitGeneration;
        let isCandidateKeySelection = "SELECT_OPTION" === step.action,
          selectedText = "SELECT_OPTIONS" === step.action ? step.selected_values[0] : null,
          matchingOptions = null === selectedText ? [] : searchRounds.flatMap(round => round.options.filter(option => option.text === selectedText));
        if (matchingOptions.length > 0 && 1 !== new Set(matchingOptions.map(option => option.value)).size) return failWithReason("ambiguous-selected-text");
        let selectedRound = isCandidateKeySelection
            ? searchRounds.find(round => round.round_id === step.round_id)
            : [...searchRounds].reverse().find(round => round.options.some(option => option.text === selectedText)),
          selectedOption = isCandidateKeySelection
            ? selectedRound?.options.find(option => option.candidate_key === step.candidate_key)
            : selectedRound?.options.find(option => option.text === selectedText);
        if (!selectedRound || !selectedOption) return failWithReason("missing-current-candidate");
        if (currentRoundId === selectedRound.round_id) {
          if (!currentGeneration?.candidates.some(candidate => isSameCandidate(candidate, selectedOption))) return failWithReason("missing-current-candidate");
          commitGeneration = currentGeneration
        } else {
          let recapture;
          try {
            (0, _cancellation.checkpoint)(),
              recapture = await deps.captureCandidates(rule.$input, selectedRound.search_input)
          } catch {
            return (0, _cancellation.checkpoint)(),
              failWithReason("selected-candidate-recapture-error")
          }
          if (("ready" === recapture.status || "no-results" === recapture.status) && holdGeneration(recapture.generation),
            (0, _cancellation.checkpoint)(),
            "invalidated" === recapture.status)
            return buildInvalidatedResult();
          if ("ready" !== recapture.status && "no-results" !== recapture.status)
            return failWithReason(`selected-candidate-recapture-${recapture.status}`);
          if (recapture.generation.invalidated) return buildInvalidatedResult();
          if (!recapture.generation.candidates.some(candidate => isSameCandidate(candidate, selectedOption))) return failWithReason("missing-current-candidate");
          currentGeneration = commitGeneration = recapture.generation,
            currentRoundId = selectedRound.round_id
        }
        let isCommitted = false;
        try {
          (0, _cancellation.checkpoint)(),
            isCommitted = await deps.commitCandidate(
              commitGeneration,
              { value: selectedOption.value, text: selectedOption.text }
            )
        } catch {
          (0, _cancellation.checkpoint)(), isCommitted = false
        }
        if ((0, _cancellation.checkpoint)(), !isCommitted) {
          if (commitGeneration.invalidated) return buildInvalidatedResult();
          return releaseHeldGeneration(),
            failWithReason("candidate-commit-failed")
        }
        return releaseHeldGeneration(),
          {
            rowIndex: rowIndex,
            fieldType: fieldType,
            attempted: true,
            success: true,
            actions: actions,
            rounds: rounds,
            selected: selectedOption
          }
      }
      if ("RETURN_EMPTY" === step.action) return failWithReason("return-empty");
      return failWithReason("retryable-failure")
    }
  } finally {
    releaseHeldGeneration()
  }
}
function isSameCandidate(candidate, option) {
  return candidate.value === option.value && candidate.text === option.text
}
function discardGeneration(deps, generation) {
  let discard = deps.discardGeneration ?? _clientSearchWidget.discardIcimsSearchGeneration;
  discard(generation)
}
async function fillSchoolOtherFallback({
  rule: rule,
  originalAnswer: originalAnswer,
  rowIndex: rowIndex,
  actions: actions,
  rounds: rounds,
  failureReason: failureReason,
  deps: deps
}) {
  let otherCapture, companionInput;
  let buildFailure = schoolFailure => ({
      rowIndex: rowIndex,
      fieldType: "school",
      attempted: true,
      success: false,
      actions: actions,
      rounds: rounds,
      failureReason: `${failureReason};school-${schoolFailure}`
    }),
    buildInvalidatedResult = () => ({
      rowIndex: rowIndex,
      fieldType: "school",
      attempted: true,
      success: false,
      actions: actions,
      rounds: rounds,
      failureReason: "trusted-invalidation"
    });
  try {
    (0, _cancellation.checkpoint)(),
      otherCapture = await deps.captureCandidates(rule.$input, "Other")
  } catch {
    return (0, _cancellation.checkpoint)(),
      buildFailure("other-capture-error")
  }
  if ((0, _cancellation.checkpoint)(),
    "invalidated" === otherCapture.status) return buildInvalidatedResult();
  if ("ready" !== otherCapture.status && "no-results" !== otherCapture.status) return buildFailure(`other-capture-${otherCapture.status}`);
  if (otherCapture.generation.invalidated) return buildInvalidatedResult();
  let otherCandidates = otherCapture.generation.candidates.filter(candidate => "other" === normalizeSearchText(candidate.text));
  if (0 === otherCandidates.length) return discardGeneration(deps, otherCapture.generation),
    buildFailure("other-missing");
  if (otherCandidates.length > 1) return discardGeneration(deps, otherCapture.generation),
    buildFailure("other-ambiguous");
  let isCommitted = false;
  try {
    (0, _cancellation.checkpoint)(),
      isCommitted = await deps.commitCandidate(otherCapture.generation, otherCandidates[0])
  } catch {
    (0, _cancellation.checkpoint)(), isCommitted = false
  }
  if ((0, _cancellation.checkpoint)(),
    !isCommitted && otherCapture.generation.invalidated) return buildInvalidatedResult();
  if (discardGeneration(deps, otherCapture.generation), !isCommitted) return buildFailure("other-commit-failed");
  try {
    (0, _cancellation.checkpoint)(),
      companionInput = deps.resolveSchoolCompanionInput(rule.$input)
  } catch {
    return (0, _cancellation.checkpoint)(),
      buildFailure("companion-resolve-error")
  }
  if ((0, _cancellation.checkpoint)(), !companionInput) return buildFailure("companion-missing");
  try {
    (0, _cancellation.checkpoint)(),
      await deps.fillCompanionInput(companionInput, originalAnswer)
  } catch {
    return (0, _cancellation.checkpoint)(),
      buildFailure("companion-fill-error")
  }
  return ((0, _cancellation.checkpoint)(),
    await waitForCompanionCommitted(rule.$input, deps.resolveSchoolCompanionInput, originalAnswer))
    ? {
      rowIndex: rowIndex,
      fieldType: "school",
      attempted: true,
      success: true,
      actions: actions,
      rounds: rounds
    }
    : buildFailure("companion-not-committed")
}
async function waitForCompanionCommitted(select, resolveCompanionInput, expectedValue) {
  let normalizedExpected = normalizeSearchText(expectedValue),
    deadline = Date.now() + 500,
    lastInput = null,
    stableSince = null;
  for (; Date.now() <= deadline;) {
    (0, _cancellation.checkpoint)();
    let now = Date.now(), companionInput = null;
    try {
      companionInput = resolveCompanionInput(select)
    } catch {
      companionInput = null
    }
    if (companionInput !== lastInput && (lastInput = companionInput, stableSince = null),
      companionInput
        && false !== companionInput.isConnected
        && normalizeSearchText(companionInput.value) === normalizedExpected) {
      if (stableSince ??= now, now - stableSince >= 50) return true
    } else stableSince = null;
    await (0, _cancellation.cancellableDelay)(10)
  }
  return false
}
function normalizeSearchText(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ")
}
let SCHOOL_LABELS = new Set(["school", "school/institution", "school name", "school/institution name"]),
  MAJOR_LABELS = new Set(["study", "major/area of study", "major", "area of study"])
