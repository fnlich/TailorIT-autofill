var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersInstitutionOptionAvailable",
    () => _optionAvailability.isSmartRecruitersOptionAvailable
  ),
  parcelHelpers.export(
    exports,
    "buildSmartRecruitersInstitutionOperation",
    () => buildSmartRecruitersInstitutionOperation
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersInstitutionOriginalAnswer",
    () => getSmartRecruitersInstitutionOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "fillSmartRecruitersInstitution",
    () => fillSmartRecruitersInstitution
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersInstitutionSearchSequence",
    () => getSmartRecruitersInstitutionSearchSequence
  ),
  parcelHelpers.export(
    exports,
    "resolveSmartRecruitersInstitutionClientSearch",
    () => resolveSmartRecruitersInstitutionClientSearch
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersInstitutionRule",
    () => isSmartRecruitersInstitutionRule
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersResolvedInstitutionValue",
    () => getSmartRecruitersResolvedInstitutionValue
  ),
  parcelHelpers.export(
    exports,
    "findExactSmartRecruitersInstitutionOption",
    () => findExactSmartRecruitersInstitutionOption
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersInstitutionModelEmpty",
    () => isSmartRecruitersInstitutionModelEmpty
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersInstitutionCommitted",
    () => isSmartRecruitersInstitutionCommitted
  );
var _optionAvailability = require("./option-availability"),
  _autofillClientSearch = require("~api/autofill-client-search");
let INSTITUTION_LABEL = "institution",
  EDUCATION_ENTRY_TAG = "oc-education-entry",
  INSTITUTION_SUGGESTION_URL = "https://jobs.smartrecruiters.com/suggestions/education/institution",
  SUGGESTION_HOSTNAME = "jobs.smartrecruiters.com",
  INSTITUTION_SUGGESTION_PATH = "/suggestions/education/institution",
  normalizeText = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
function isValidInstitutionSuggestionUrl(url) {
  try {
    let parsedUrl = new URL(url);
    return "https:" === parsedUrl.protocol
      && parsedUrl.hostname === SUGGESTION_HOSTNAME
      && parsedUrl.pathname === INSTITUTION_SUGGESTION_PATH
  } catch {
    return false
  }
}
function isInsideEducationEntry(element) {
  let currentNode = element, visitedNodes = new Set;
  for (; currentNode && !visitedNodes.has(currentNode);) {
    if (visitedNodes.add(currentNode),
      normalizeText(currentNode.localName) === EDUCATION_ENTRY_TAG) return true;
    let parentNode = currentNode.parentElement || currentNode.parentNode;
    if (parentNode && parentNode !== currentNode) {
      currentNode = parentNode;
      continue
    }
    let rootNode = currentNode.getRootNode?.();
    currentNode = rootNode?.host || currentNode.host || null
  }
  return false
}
function buildSmartRecruitersInstitutionOperation({
  originalAnswer: originalAnswer,
  language: language,
  requestUrl: requestUrl = INSTITUTION_SUGGESTION_URL
}) {
  if (!isValidInstitutionSuggestionUrl(requestUrl)) throw Error("Invalid SmartRecruiters Institution suggestion URL");
  return {
    field_type: "school",
    question: "Which Institution matches the candidate's education?",
    description: "Search the SmartRecruiters Institution suggestions and select the exact matching school.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: INSTITUTION_SUGGESTION_URL,
      allowed_methods: ["POST"],
      headers: {
        accept: "application/json, text/plain, */*",
        "content-type": "application/json"
      },
      params: [
        {
          name: "query",
          location: "body",
          description: "Free-text Institution search query.",
          default_value: "",
          isSearchParam: true
        },
        {
          name: "language",
          location: "body",
          description: "SmartRecruiters result language.",
          default_value: language?.trim() || "en",
          isMetaParam: true
        }
      ]
    }
  }
}
function getSmartRecruitersInstitutionOriginalAnswer(education) {
  for (let key of ["rawSchool", "Institution", "School"]) {
    let rawValue = education[key];
    if ("string" != typeof rawValue) continue;
    let trimmedValue = rawValue.trim();
    if (trimmedValue) return trimmedValue
  }
  return ""
}
async function fillSmartRecruitersInstitution(target, originalAnswer, handlers) {
  let trimmedAnswer = originalAnswer.trim(), rounds = [];
  if (!trimmedAnswer) return { success: false, rounds: rounds, failureReason: "missing-original-answer" };
  let clientSearchResult = await resolveSmartRecruitersInstitutionClientSearch(target, trimmedAnswer, handlers);
  if (clientSearchResult.success) return clientSearchResult;
  try {
    let committed = await handlers.fillOriginalValue(target, trimmedAnswer);
    return {
      success: committed,
      rounds: clientSearchResult.rounds,
      ...committed ? {} : { failureReason: "original-value-commit-failed" }
    }
  } catch {
    return {
      success: false,
      rounds: clientSearchResult.rounds,
      failureReason: "original-value-commit-failed"
    }
  }
}
let normalizeSearchInput = searchInput => searchInput.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
function getSmartRecruitersInstitutionSearchSequence(query) {
  let normalizedQuery = query.replace(/\s+/gu, " ").trim();
  if (!normalizedQuery) return [];
  let words = normalizedQuery.split(" "),
    searchSequence = [normalizedQuery];
  for (; words.length > 2;) words.pop(), searchSequence.push(words.join(" "));
  return searchSequence
}
function findSelectedOption(rounds, selectedValues) {
  if (1 !== selectedValues.length) return null;
  let selectedValue = selectedValues[0];
  if ("string" != typeof selectedValue || !selectedValue.trim()) return null;
  let matchingOptions = rounds.flatMap(round => round.options).filter(option => option.text === selectedValue);
  return 0 === matchingOptions.length || 1 !== new Set(matchingOptions.map(matchingOption => matchingOption.value)).size
    ? null
    : matchingOptions[0]
}
async function resolveSmartRecruitersInstitutionClientSearch(target, originalAnswer, handlers) {
  let trimmedAnswer = originalAnswer.trim(),
    rounds = [],
    resolveSessionId = "",
    stepRequest = {
      source: "smartrecruiters",
      field_type: "school",
      question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)("school"),
      original_answer: trimmedAnswer
    };
  if (!trimmedAnswer) return { success: false, rounds: rounds, failureReason: "missing-original-answer" };
  try {
    for (let roundIndex = 0; roundIndex < 5; roundIndex += 1) {
      let step = await handlers.requestStep(stepRequest);
      if ("REQUEST_SEARCH" === step.action) {
        let sessionId = String(step.resolve_session_id ?? "").trim();
        if (!sessionId) return { success: false, rounds: rounds, failureReason: "missing-resolve-session" };
        if (resolveSessionId && resolveSessionId !== sessionId) return { success: false, rounds: rounds, failureReason: "resolve-session-changed" };
        resolveSessionId = sessionId;
        let normalizedSearch = normalizeSearchInput(step.search_input);
        if (!normalizedSearch
          || rounds.some(previousRound => normalizeSearchInput(previousRound.search_input) === normalizedSearch)
          || rounds.some(previousRound => previousRound.round_id === step.round_id))
          return { success: false, rounds: rounds, failureReason: "repeated-search" };
        let captureResult = await handlers.captureCandidates(target, step.search_input);
        if ("failed" === captureResult.status) return { success: false, rounds: rounds, failureReason: "search-failed" };
        let round = {
          round_id: step.round_id,
          search_input: captureResult.searchInput?.trim() || step.search_input,
          options: captureResult.candidates.slice(0, 25).map(candidate => ({ ...candidate }))
        };
        rounds.push(round),
          stepRequest = {
            resolve_session_id: resolveSessionId,
            round_id: round.round_id,
            execution_status: "COMPLETED",
            options: round.options.map(option => ({ ...option }))
          };
        continue
      }
      if ("SELECT_OPTIONS" === step.action) {
        let selectedOption = findSelectedOption(rounds, step.selected_values);
        if (!selectedOption) return { success: false, rounds: rounds, failureReason: "invalid-selection" };
        let matchedRound = rounds.find(searchRound => searchRound.options.some(option => option.text === selectedOption.text && option.value === selectedOption.value)),
          committed = await handlers.commitCandidate(target, selectedOption, matchedRound?.search_input);
        if (!committed) return {
          success: false,
          rounds: rounds,
          selected: selectedOption,
          failureReason: "exact-commit-failed"
        };
        return { success: true, rounds: rounds, selected: selectedOption }
      }
      return {
        success: false,
        rounds: rounds,
        failureReason: "RETURN_EMPTY" === step.action ? "empty" : "retryable-failure"
      }
    }
    return { success: false, rounds: rounds, failureReason: "round-limit" }
  } catch {
    return { success: false, rounds: rounds, failureReason: "client-search-failed" }
  }
}
function isSmartRecruitersInstitutionRule(rule) {
  return normalizeText(rule.label) === INSTITUTION_LABEL
    && (isInsideEducationEntry(rule.$input) || isInsideEducationEntry(rule.$label))
}
function getSmartRecruitersResolvedInstitutionValue(resolveResponse) {
  if (resolveResponse?.result?.action !== "SELECT_OPTIONS" || !Array.isArray(resolveResponse.result.selected_values))
    return "";
  let selectedValue = resolveResponse.result.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
function findExactSmartRecruitersInstitutionOption(options, value) {
  let normalizedValue = normalizeText(value);
  return normalizedValue
      && options.find(option => {
        if (!(0, _optionAvailability.isSmartRecruitersOptionAvailable)(option)) return false;
        let optionValue = normalizeText(option.getAttribute?.("value"));
        return "#spl-custom-option" !== optionValue
          && (optionValue === normalizedValue || normalizeText(option.textContent) === normalizedValue)
      })
    || null
}
function isSmartRecruitersInstitutionModelEmpty(modelValue) {
  return null == modelValue || "string" == typeof modelValue && !modelValue.trim()
}
function isSmartRecruitersInstitutionCommitted({
  inputValue: inputValue,
  resolvedValue: resolvedValue,
  expanded: expanded,
  autocompleteValue: autocompleteValue
}) {
  let normalizedResolved = normalizeText(resolvedValue),
    hasAutocompleteValue = "string" == typeof autocompleteValue
      ? !!autocompleteValue.trim()
      : "object" == typeof autocompleteValue && null !== autocompleteValue && !Array.isArray(autocompleteValue);
  return !!normalizedResolved && normalizeText(inputValue) === normalizedResolved && "true" !== expanded && hasAutocompleteValue
}
