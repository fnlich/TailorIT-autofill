import { API_DOMAIN } from "./env-resolver";
import { CLIENT_SEARCH_QUESTIONS, MAX_TEXT_LENGTH, MAX_SEARCH_INPUT_LENGTH, MAX_VALUE_LENGTH, MAX_ID_LENGTH, MAX_OPTIONS_COUNT, MAX_RETRY_AFTER_MS, FAILURE_CODES, UUID_PATTERN, START_REQUEST_FIELDS, CONTINUE_REQUEST_FIELDS, OPTION_FIELDS } from "../constants/api";
export function getAutofillClientSearchQuestion(fieldType) {
  return CLIENT_SEARCH_QUESTIONS[fieldType];
}
function createPayloadError(detail) {
  return Error(`Invalid autofill client-search payload: ${detail}`);
}
function assertPlainObject(candidate, label) {
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate) || Object.getPrototypeOf(candidate) !== Object.prototype && Object.getPrototypeOf(candidate) !== null) throw createPayloadError(`${label} must be an object`);
}
function assertExactFields(target, allowedFields, label, requiredFields = allowedFields) {
  const ownKeys = Reflect.ownKeys(target);
  for (const key of ownKeys) {
    if (typeof key !== "string") throw createPayloadError(`${label} contains a symbol field`);
    if (!allowedFields.includes(key)) throw createPayloadError(`${label} contains unknown field ${key}`);
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) throw createPayloadError(`${label}.${key} must be an enumerable data property`);
  }
  const missingField = requiredFields.find(requiredField => !ownKeys.includes(requiredField));
  if (missingField) throw createPayloadError(`${label} is missing field ${missingField}`);
}
function readDataProperty(target, key, label) {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) throw createPayloadError(`${label} must be an enumerable data property`);
  return descriptor.value;
}
function assertBoundedString(text, maxLength, label) {
  if (typeof text !== "string" || text.trim().length === 0 || text.length > maxLength) throw createPayloadError(`${label} must be a non-empty string no longer than ${maxLength}`);
  return text;
}
function normalizeOption(option) {
  assertPlainObject(option, "option");
  assertExactFields(option, OPTION_FIELDS, "option", ["candidate_key", "value", "text"]);
  return {
    candidate_key: assertBoundedString(option.candidate_key, MAX_ID_LENGTH, "option.candidate_key"),
    value: assertBoundedString(option.value, MAX_VALUE_LENGTH, "option.value"),
    text: assertBoundedString(option.text, MAX_TEXT_LENGTH, "option.text"),
    ...(Object.hasOwn(option, "domain") ? {
      domain: assertBoundedString(option.domain, MAX_VALUE_LENGTH, "option.domain")
    } : {})
  };
}
function normalizeOptions(options) {
  if (!Array.isArray(options)) throw createPayloadError("request.options must be an array");
  if (options.length > MAX_OPTIONS_COUNT) throw createPayloadError(`request.options cannot exceed ${MAX_OPTIONS_COUNT}`);
  const normalizedOptions = [];
  const seenCandidateKeys = new Set();
  for (const option of options) {
    const normalizedOption = normalizeOption(option);
    if (seenCandidateKeys.has(normalizedOption.candidate_key)) throw createPayloadError("request.options contains a duplicate candidate_key");
    seenCandidateKeys.add(normalizedOption.candidate_key);
    normalizedOptions.push(normalizedOption);
  }
  return normalizedOptions;
}
function normalizeStartRequest(request) {
  if (typeof request.source !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(request.source)) throw createPayloadError("request.source must be a lowercase ATS identifier of 1..64 characters");
  if (request.field_type !== "school" && request.field_type !== "major" && request.field_type !== "degree" && request.field_type !== "location" && request.field_type !== "company") throw createPayloadError("request.field_type must equal school, major, degree, location, or company");
  return {
    source: request.source,
    field_type: request.field_type,
    question: assertBoundedString(request.question, MAX_TEXT_LENGTH, "request.question"),
    original_answer: assertBoundedString(request.original_answer, MAX_TEXT_LENGTH, "request.original_answer")
  };
}
export function normalizeAutofillClientSearchStepRequest(request) {
  assertPlainObject(request, "request");
  const ownKeys = Reflect.ownKeys(request);
  if (ownKeys.includes("source")) {
    assertExactFields(request, START_REQUEST_FIELDS, "request");
    return normalizeStartRequest(request);
  }
  assertExactFields(request, CONTINUE_REQUEST_FIELDS, "request", ["resolve_session_id", "round_id", "options"]);
  const executionFields: Record<string, any> = {};
  if (Object.hasOwn(request, "execution_status")) {
    if (!["COMPLETED", "PENDING", "TRANSIENT_ERROR", "PERMANENT_ERROR"].includes(request.execution_status)) throw createPayloadError("request.execution_status is unsupported");
    executionFields.execution_status = request.execution_status;
  }
  if (Object.hasOwn(request, "execution_attempt")) {
    if (typeof request.execution_attempt !== "number" || !Number.isSafeInteger(request.execution_attempt) || request.execution_attempt < 0 || request.execution_attempt > 2 || !executionFields.execution_status || executionFields.execution_status === "COMPLETED") throw createPayloadError("request.execution_attempt must be an integer 0..2 for incomplete execution");
    executionFields.execution_attempt = request.execution_attempt;
  }
  return {
    resolve_session_id: assertBoundedString(request.resolve_session_id, MAX_ID_LENGTH, "request.resolve_session_id"),
    round_id: assertBoundedString(request.round_id, MAX_ID_LENGTH, "request.round_id"),
    options: normalizeOptions(request.options),
    ...executionFields
  };
}
function validateStepResponse(response, request) {
  assertPlainObject(response, "response");
  const action = readDataProperty(response, "action", "response.action");
  if ("options" in request && request.execution_status && request.execution_status !== "COMPLETED" && action !== "RETRYABLE_FAILURE") throw createPayloadError("incomplete execution cannot select, terminate empty, or start another search");
  if (action === "REQUEST_SEARCH") {
    assertExactFields(response, ["action", "resolve_session_id", "round_id", "search_input", "reason"], "REQUEST_SEARCH response", ["action", "resolve_session_id", "round_id", "search_input"]);
    const resolveSessionId = assertBoundedString(response.resolve_session_id, MAX_ID_LENGTH, "response.resolve_session_id");
    const roundId = assertBoundedString(response.round_id, MAX_ID_LENGTH, "response.round_id");
    if ("round_id" in request && request.round_id === roundId) throw createPayloadError("REQUEST_SEARCH must use a fresh round_id");
    const searchInput = assertBoundedString(response.search_input, MAX_SEARCH_INPUT_LENGTH, "response.search_input");
    const searchResponse: Record<string, any> = {
      action: "REQUEST_SEARCH",
      resolve_session_id: resolveSessionId,
      round_id: roundId,
      search_input: searchInput
    };
    if (Object.prototype.hasOwnProperty.call(response, "reason")) searchResponse.reason = assertBoundedString(response.reason, MAX_TEXT_LENGTH, "response.reason");
    return searchResponse;
  }
  if (action === "SELECT_OPTIONS") {
    if (!("options" in request)) throw createPayloadError("SELECT_OPTIONS is not allowed on a start request");
    assertExactFields(response, ["action", "selected_values", "round_id", "selected_candidate_key"], "SELECT_OPTIONS response", ["action", "selected_values"]);
    if (!Array.isArray(response.selected_values) || response.selected_values.length !== 1) throw createPayloadError("SELECT_OPTIONS response.selected_values must contain exactly one item");
    const selectedText = assertBoundedString(response.selected_values[0], MAX_TEXT_LENGTH, "response.selected_values[0]");
    if (Object.hasOwn(response, "round_id") || Object.hasOwn(response, "selected_candidate_key")) {
      const selectedRoundId = assertBoundedString(response.round_id, MAX_ID_LENGTH, "response.round_id");
      const selectedCandidateKey = assertBoundedString(response.selected_candidate_key, MAX_ID_LENGTH, "response.selected_candidate_key");
      const candidateMatchedOptions = request.options.filter(option => option.candidate_key === selectedCandidateKey && option.text === selectedText);
      if (selectedRoundId !== request.round_id || candidateMatchedOptions.length !== 1) throw createPayloadError("SELECT_OPTIONS must reference current round and candidate identity");
      return {
        action: "SELECT_OPTIONS",
        selected_values: [candidateMatchedOptions[0].text],
        round_id: selectedRoundId,
        selected_candidate_key: selectedCandidateKey
      };
    }
    const textMatchedOptions = request.options.filter(option => option.text === selectedText);
    if (textMatchedOptions.length === 0) throw createPayloadError("SELECT_OPTIONS must reference exact text from current options");
    if (new Set(textMatchedOptions.map(option => option.value)).size !== 1) throw createPayloadError("SELECT_OPTIONS text must identify one canonical native value");
    return {
      action: "SELECT_OPTIONS",
      selected_values: [textMatchedOptions[0].text]
    };
  }
  if (action === "RETURN_EMPTY") {
    assertExactFields(response, ["action"], "RETURN_EMPTY response");
    if (!("options" in request) && request.field_type !== "school") throw createPayloadError("RETURN_EMPTY is not allowed on a start request");
    return {
      action: "RETURN_EMPTY"
    };
  }
  if (action === "RETRYABLE_FAILURE") {
    assertExactFields(response, ["action", "failure_code", "diagnostic_id", "retry_after_ms", "retryable"], "RETRYABLE_FAILURE response", ["action"]);
    const hasFailureCode = Object.prototype.hasOwnProperty.call(response, "failure_code");
    const hasDiagnosticId = Object.prototype.hasOwnProperty.call(response, "diagnostic_id");
    const hasRetryAfterMs = Object.prototype.hasOwnProperty.call(response, "retry_after_ms");
    const hasRetryable = Object.hasOwn(response, "retryable");
    if (!hasFailureCode && !hasDiagnosticId && !hasRetryAfterMs && !hasRetryable) return {
      action: "RETRYABLE_FAILURE"
    };
    if (!hasFailureCode || !hasDiagnosticId) throw createPayloadError("RETRYABLE_FAILURE failure_code and diagnostic_id must be provided together");
    const failureCode = readDataProperty(response, "failure_code", "response.failure_code");
    const diagnosticId = readDataProperty(response, "diagnostic_id", "response.diagnostic_id");
    if (typeof failureCode !== "string" || !FAILURE_CODES.has(failureCode)) throw createPayloadError("RETRYABLE_FAILURE failure_code is unsupported");
    if (typeof diagnosticId !== "string" || !UUID_PATTERN.test(diagnosticId)) throw createPayloadError("RETRYABLE_FAILURE diagnostic_id must be a canonical lowercase UUID");
    const failureResponse: Record<string, any> = {
      action: "RETRYABLE_FAILURE",
      failure_code: failureCode,
      diagnostic_id: diagnosticId
    };
    if (hasRetryable) {
      const isRetryableFailureCode = ["CLIENT_SEARCH_PENDING", "CLIENT_SEARCH_TRANSIENT_ERROR", "MODEL_CALL_FAILED", "MODEL_RETRYABLE", "SESSION_STORE_FAILED"].includes(failureCode);
      if (typeof response.retryable !== "boolean" || response.retryable !== isRetryableFailureCode || !response.retryable && hasRetryAfterMs) throw createPayloadError("RETRYABLE_FAILURE retryable must match failure_code and backoff policy");
      failureResponse.retryable = response.retryable;
    }
    if (hasRetryAfterMs) {
      const retryAfterMs = readDataProperty(response, "retry_after_ms", "response.retry_after_ms");
      if (typeof retryAfterMs !== "number" || !Number.isSafeInteger(retryAfterMs) || retryAfterMs < 0 || retryAfterMs > MAX_RETRY_AFTER_MS) throw createPayloadError(`RETRYABLE_FAILURE retry_after_ms must be an integer between 0 and ${MAX_RETRY_AFTER_MS}`);
      failureResponse.retry_after_ms = retryAfterMs;
    }
    return failureResponse;
  }
  throw createPayloadError("response.action is unsupported");
}
export function validateAutofillClientSearchStepResponse(response, request) {
  const normalizedRequest = normalizeAutofillClientSearchStepRequest(request);
  return validateStepResponse(response, normalizedRequest);
}
export async function fetchAutofillClientSearchStep(request) {
  let responseBody;
  const normalizedRequest = normalizeAutofillClientSearchStepRequest(request);
  const response = await fetch(`${API_DOMAIN}/dd/autofill/autofill-option-resolve/client-search-step`, {
    credentials: "include",
    method: "POST",
    headers: {
      accept: "*/*",
      "cache-control": "no-cache",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(normalizedRequest)
  });
  if (!response.ok) throw Error(`Failed to resolve autofill client-search step: ${response.status} ${response.statusText}`);
  try {
    responseBody = await response.json();
  } catch {
    throw Error("Failed to parse autofill client-search response");
  }
  assertPlainObject(responseBody, "Swan response");
  if (!Object.prototype.hasOwnProperty.call(responseBody, "success") || responseBody.success !== true || !Object.prototype.hasOwnProperty.call(responseBody, "result")) throw createPayloadError("Swan response does not contain a successful result");
  return validateAutofillClientSearchStepResponse(responseBody.result, normalizedRequest);
}
