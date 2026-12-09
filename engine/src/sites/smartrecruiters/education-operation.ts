import { isSmartRecruitersOptionAvailable } from "./option-availability";
import { INSTITUTION_LABEL, EDUCATION_ENTRY_TAG, INSTITUTION_SUGGESTION_URL, SUGGESTION_HOSTNAME, INSTITUTION_SUGGESTION_PATH } from "../../constants/sites/smartrecruiters";
export { isSmartRecruitersOptionAvailable as isSmartRecruitersInstitutionOptionAvailable } from "./option-availability";
import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
const normalizeText = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
function isValidInstitutionSuggestionUrl(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && parsedUrl.hostname === SUGGESTION_HOSTNAME && parsedUrl.pathname === INSTITUTION_SUGGESTION_PATH;
  } catch {
    return false;
  }
}
function isInsideEducationEntry(element) {
  let currentNode = element;
  const visitedNodes = new Set();
  while (currentNode && !visitedNodes.has(currentNode)) {
    visitedNodes.add(currentNode);
    if (normalizeText(currentNode.localName) === EDUCATION_ENTRY_TAG) return true;
    const parentNode = currentNode.parentElement || currentNode.parentNode;
    if (parentNode && parentNode !== currentNode) {
      currentNode = parentNode;
      continue;
    }
    const rootNode = currentNode.getRootNode?.();
    currentNode = rootNode?.host || currentNode.host || null;
  }
  return false;
}
export function buildSmartRecruitersInstitutionOperation({
  originalAnswer,
  language,
  requestUrl = INSTITUTION_SUGGESTION_URL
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
      params: [{
        name: "query",
        location: "body",
        description: "Free-text Institution search query.",
        default_value: "",
        isSearchParam: true
      }, {
        name: "language",
        location: "body",
        description: "SmartRecruiters result language.",
        default_value: language?.trim() || "en",
        isMetaParam: true
      }]
    }
  };
}
export function getSmartRecruitersInstitutionOriginalAnswer(education) {
  for (const key of ["rawSchool", "Institution", "School"]) {
    const rawValue = education[key];
    if (typeof rawValue !== "string") continue;
    const trimmedValue = rawValue.trim();
    if (trimmedValue) return trimmedValue;
  }
  return "";
}
export async function fillSmartRecruitersInstitution(target, originalAnswer, handlers) {
  const trimmedAnswer = originalAnswer.trim();
  const rounds = [];
  if (!trimmedAnswer) return {
    success: false,
    rounds,
    failureReason: "missing-original-answer"
  };
  const clientSearchResult = await resolveSmartRecruitersInstitutionClientSearch(target, trimmedAnswer, handlers);
  if (clientSearchResult.success) return clientSearchResult;
  try {
    const committed = await handlers.fillOriginalValue(target, trimmedAnswer);
    return {
      success: committed,
      rounds: clientSearchResult.rounds,
      ...(committed ? {} : {
        failureReason: "original-value-commit-failed"
      })
    };
  } catch {
    return {
      success: false,
      rounds: clientSearchResult.rounds,
      failureReason: "original-value-commit-failed"
    };
  }
}
const normalizeSearchInput = searchInput => searchInput.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
export function getSmartRecruitersInstitutionSearchSequence(query) {
  const normalizedQuery = query.replace(/\s+/gu, " ").trim();
  if (!normalizedQuery) return [];
  const words = normalizedQuery.split(" ");
  const searchSequence = [normalizedQuery];
  while (words.length > 2) {
    words.pop();
    searchSequence.push(words.join(" "));
  }
  return searchSequence;
}
function findSelectedOption(rounds, selectedValues) {
  if (selectedValues.length !== 1) return null;
  const selectedValue = selectedValues[0];
  if (typeof selectedValue !== "string" || !selectedValue.trim()) return null;
  const matchingOptions = rounds.flatMap(round => round.options).filter(option => option.text === selectedValue);
  return matchingOptions.length === 0 || new Set(matchingOptions.map(matchingOption => matchingOption.value)).size !== 1 ? null : matchingOptions[0];
}
export async function resolveSmartRecruitersInstitutionClientSearch(target, originalAnswer, handlers) {
  const trimmedAnswer = originalAnswer.trim();
  const rounds = [];
  let resolveSessionId = "";
  let stepRequest = {
    source: "smartrecruiters",
    field_type: "school",
    question: getAutofillClientSearchQuestion("school"),
    original_answer: trimmedAnswer
  };
  if (!trimmedAnswer) return {
    success: false,
    rounds,
    failureReason: "missing-original-answer"
  };
  try {
    for (let roundIndex = 0; roundIndex < 5; roundIndex += 1) {
      const step = await handlers.requestStep(stepRequest);
      if (step.action === "REQUEST_SEARCH") {
        const sessionId = String(step.resolve_session_id ?? "").trim();
        if (!sessionId) return {
          success: false,
          rounds,
          failureReason: "missing-resolve-session"
        };
        if (resolveSessionId && resolveSessionId !== sessionId) return {
          success: false,
          rounds,
          failureReason: "resolve-session-changed"
        };
        resolveSessionId = sessionId;
        const normalizedSearch = normalizeSearchInput(step.search_input);
        if (!normalizedSearch || rounds.some(previousRound => normalizeSearchInput(previousRound.search_input) === normalizedSearch) || rounds.some(previousRound => previousRound.round_id === step.round_id)) return {
          success: false,
          rounds,
          failureReason: "repeated-search"
        };
        const captureResult = await handlers.captureCandidates(target, step.search_input);
        if (captureResult.status === "failed") return {
          success: false,
          rounds,
          failureReason: "search-failed"
        };
        const round = {
          round_id: step.round_id,
          search_input: captureResult.searchInput?.trim() || step.search_input,
          options: captureResult.candidates.slice(0, 25).map(candidate => ({
            ...candidate
          }))
        };
        rounds.push(round);
        stepRequest = ({
          resolve_session_id: resolveSessionId,
          round_id: round.round_id,
          execution_status: "COMPLETED",
          options: round.options.map(option => ({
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
        const matchedRound = rounds.find(searchRound => searchRound.options.some(option => option.text === selectedOption.text && option.value === selectedOption.value));
        const committed = await handlers.commitCandidate(target, selectedOption, matchedRound?.search_input);
        if (!committed) return {
          success: false,
          rounds,
          selected: selectedOption,
          failureReason: "exact-commit-failed"
        };
        return {
          success: true,
          rounds,
          selected: selectedOption
        };
      }
      return {
        success: false,
        rounds,
        failureReason: step.action === "RETURN_EMPTY" ? "empty" : "retryable-failure"
      };
    }
    return {
      success: false,
      rounds,
      failureReason: "round-limit"
    };
  } catch {
    return {
      success: false,
      rounds,
      failureReason: "client-search-failed"
    };
  }
}
export function isSmartRecruitersInstitutionRule(rule) {
  return normalizeText(rule.label) === INSTITUTION_LABEL && (isInsideEducationEntry(rule.$input) || isInsideEducationEntry(rule.$label));
}
export function getSmartRecruitersResolvedInstitutionValue(resolveResponse) {
  if (resolveResponse?.result?.action !== "SELECT_OPTIONS" || !Array.isArray(resolveResponse.result.selected_values)) return "";
  const selectedValue = resolveResponse.result.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
export function findExactSmartRecruitersInstitutionOption(options, value) {
  const normalizedValue = normalizeText(value);
  return normalizedValue && options.find(option => {
    if (!isSmartRecruitersOptionAvailable(option)) return false;
    const optionValue = normalizeText(option.getAttribute?.("value"));
    return optionValue !== "#spl-custom-option" && (optionValue === normalizedValue || normalizeText(option.textContent) === normalizedValue);
  }) || null;
}
export function isSmartRecruitersInstitutionModelEmpty(modelValue) {
  return modelValue == null || typeof modelValue === "string" && !modelValue.trim();
}
export function isSmartRecruitersInstitutionCommitted({
  inputValue,
  resolvedValue,
  expanded,
  autocompleteValue
}) {
  const normalizedResolved = normalizeText(resolvedValue);
  const hasAutocompleteValue = typeof autocompleteValue === "string" ? !!autocompleteValue.trim() : typeof autocompleteValue === "object" && autocompleteValue !== null && !Array.isArray(autocompleteValue);
  return !!normalizedResolved && normalizeText(inputValue) === normalizedResolved && expanded !== "true" && hasAutocompleteValue;
}
