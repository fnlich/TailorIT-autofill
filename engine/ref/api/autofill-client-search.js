var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getAutofillClientSearchQuestion",
    () => getAutofillClientSearchQuestion
  ),
  parcelHelpers.export(
    exports,
    "normalizeAutofillClientSearchStepRequest",
    () => normalizeAutofillClientSearchStepRequest
  ),
  parcelHelpers.export(
    exports,
    "validateAutofillClientSearchStepResponse",
    () => validateAutofillClientSearchStepResponse
  ),
  parcelHelpers.export(
    exports,
    "fetchAutofillClientSearchStep",
    () => fetchAutofillClientSearchStep
  );
var _envResolver = require("./env-resolver");
let CLIENT_SEARCH_QUESTIONS = Object.freeze({
  school: "What school did you attend?",
  major: "What was your field of study?",
  degree: "What degree did you earn?",
  location: "What city do you live in?",
  company: "What company did you work for?"
});
function getAutofillClientSearchQuestion(fieldType) {
  return CLIENT_SEARCH_QUESTIONS[fieldType]
}
let MAX_TEXT_LENGTH = 512,
  MAX_SEARCH_INPUT_LENGTH = 256,
  MAX_VALUE_LENGTH = 256,
  MAX_ID_LENGTH = 128,
  MAX_OPTIONS_COUNT = 25,
  MAX_RETRY_AFTER_MS = 6e4,
  FAILURE_CODES = new Set([
    "REQUEST_INVALID", "MODEL_CALL_FAILED", "MODEL_RESPONSE_INVALID", "MODEL_RETRYABLE",
    "MODEL_RETRY_NOT_SUPPORTED", "CLIENT_SEARCH_PENDING", "CLIENT_SEARCH_TRANSIENT_ERROR",
    "CLIENT_SEARCH_PERMANENT_ERROR", "CLIENT_SEARCH_RETRY_EXHAUSTED", "SESSION_STATE_INVALID",
    "SESSION_CONFLICT", "SESSION_STORE_FAILED", "INTERNAL_ERROR"
  ]),
  UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  START_REQUEST_FIELDS = ["source", "field_type", "question", "original_answer"],
  CONTINUE_REQUEST_FIELDS = ["resolve_session_id", "round_id", "options", "execution_status", "execution_attempt"],
  OPTION_FIELDS = ["candidate_key", "value", "text", "domain"];
function createPayloadError(detail) {
  return Error(`Invalid autofill client-search payload: ${detail}`)
}
function assertPlainObject(candidate, label) {
  if ("object" != typeof candidate
    || null === candidate
    || Array.isArray(candidate)
    || Object.getPrototypeOf(candidate) !== Object.prototype && null !== Object.getPrototypeOf(candidate))
    throw createPayloadError(`${label} must be an object`)
}
function assertExactFields(target, allowedFields, label, requiredFields = allowedFields) {
  let ownKeys = Reflect.ownKeys(target);
  for (let key of ownKeys) {
    if ("string" != typeof key) throw createPayloadError(`${label} contains a symbol field`);
    if (!allowedFields.includes(key)) throw createPayloadError(`${label} contains unknown field ${key}`);
    let descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (!descriptor || true !== descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value"))
      throw createPayloadError(`${label}.${key} must be an enumerable data property`)
  }
  let missingField = requiredFields.find(requiredField => !ownKeys.includes(requiredField));
  if (missingField) throw createPayloadError(`${label} is missing field ${missingField}`)
}
function readDataProperty(target, key, label) {
  let descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (!descriptor || true !== descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value"))
    throw createPayloadError(`${label} must be an enumerable data property`);
  return descriptor.value
}
function assertBoundedString(text, maxLength, label) {
  if ("string" != typeof text || 0 === text.trim().length || text.length > maxLength)
    throw createPayloadError(`${label} must be a non-empty string no longer than ${maxLength}`);
  return text
}
function normalizeOption(option) {
  return assertPlainObject(option, "option"),
    assertExactFields(option, OPTION_FIELDS, "option", ["candidate_key", "value", "text"]),
    {
      candidate_key: assertBoundedString(option.candidate_key, MAX_ID_LENGTH, "option.candidate_key"),
      value: assertBoundedString(option.value, MAX_VALUE_LENGTH, "option.value"),
      text: assertBoundedString(option.text, MAX_TEXT_LENGTH, "option.text"),
      ...Object.hasOwn(option, "domain") ? {
        domain: assertBoundedString(option.domain, MAX_VALUE_LENGTH, "option.domain")
      } : {}
    }
}
function normalizeOptions(options) {
  if (!Array.isArray(options)) throw createPayloadError("request.options must be an array");
  if (options.length > MAX_OPTIONS_COUNT) throw createPayloadError(`request.options cannot exceed ${MAX_OPTIONS_COUNT}`);
  let normalizedOptions = [], seenCandidateKeys = new Set;
  for (let option of options) {
    let normalizedOption = normalizeOption(option);
    if (seenCandidateKeys.has(normalizedOption.candidate_key)) throw createPayloadError("request.options contains a duplicate candidate_key");
    seenCandidateKeys.add(normalizedOption.candidate_key),
      normalizedOptions.push(normalizedOption)
  }
  return normalizedOptions
}
function normalizeStartRequest(request) {
  if ("string" != typeof request.source || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(request.source))
    throw createPayloadError("request.source must be a lowercase ATS identifier of 1..64 characters");
  if ("school" !== request.field_type
    && "major" !== request.field_type
    && "degree" !== request.field_type
    && "location" !== request.field_type
    && "company" !== request.field_type)
    throw createPayloadError("request.field_type must equal school, major, degree, location, or company");
  return {
    source: request.source,
    field_type: request.field_type,
    question: assertBoundedString(request.question, MAX_TEXT_LENGTH, "request.question"),
    original_answer: assertBoundedString(request.original_answer, MAX_TEXT_LENGTH, "request.original_answer")
  }
}
function normalizeAutofillClientSearchStepRequest(request) {
  assertPlainObject(request, "request");
  let ownKeys = Reflect.ownKeys(request);
  if (ownKeys.includes("source")) return assertExactFields(request, START_REQUEST_FIELDS, "request"),
    normalizeStartRequest(request);
  assertExactFields(
    request,
    CONTINUE_REQUEST_FIELDS,
    "request",
    ["resolve_session_id", "round_id", "options"]
  );
  let executionFields = {};
  if (Object.hasOwn(request, "execution_status")) {
    if (!["COMPLETED", "PENDING", "TRANSIENT_ERROR", "PERMANENT_ERROR"].includes(request.execution_status))
      throw createPayloadError("request.execution_status is unsupported");
    executionFields.execution_status = request.execution_status
  }
  if (Object.hasOwn(request, "execution_attempt")) {
    if ("number" != typeof request.execution_attempt
      || !Number.isSafeInteger(request.execution_attempt)
      || request.execution_attempt < 0
      || request.execution_attempt > 2
      || !executionFields.execution_status
      || "COMPLETED" === executionFields.execution_status)
      throw createPayloadError("request.execution_attempt must be an integer 0..2 for incomplete execution");
    executionFields.execution_attempt = request.execution_attempt
  }
  return {
    resolve_session_id: assertBoundedString(request.resolve_session_id, MAX_ID_LENGTH, "request.resolve_session_id"),
    round_id: assertBoundedString(request.round_id, MAX_ID_LENGTH, "request.round_id"),
    options: normalizeOptions(request.options),
    ...executionFields
  }
}
function validateStepResponse(response, request) {
  assertPlainObject(response, "response");
  let action = readDataProperty(response, "action", "response.action");
  if ("options" in request
    && request.execution_status
    && "COMPLETED" !== request.execution_status
    && "RETRYABLE_FAILURE" !== action)
    throw createPayloadError("incomplete execution cannot select, terminate empty, or start another search");
  if ("REQUEST_SEARCH" === action) {
    assertExactFields(
      response,
      ["action", "resolve_session_id", "round_id", "search_input", "reason"],
      "REQUEST_SEARCH response",
      ["action", "resolve_session_id", "round_id", "search_input"]
    );
    let resolveSessionId = assertBoundedString(
        response.resolve_session_id,
        MAX_ID_LENGTH,
        "response.resolve_session_id"
      ),
      roundId = assertBoundedString(response.round_id, MAX_ID_LENGTH, "response.round_id");
    if ("round_id" in request && request.round_id === roundId) throw createPayloadError("REQUEST_SEARCH must use a fresh round_id");
    let searchInput = assertBoundedString(response.search_input, MAX_SEARCH_INPUT_LENGTH, "response.search_input"),
      searchResponse = {
        action: "REQUEST_SEARCH",
        resolve_session_id: resolveSessionId,
        round_id: roundId,
        search_input: searchInput
      };
    return Object.prototype.hasOwnProperty.call(response, "reason")
      && (searchResponse.reason = assertBoundedString(response.reason, MAX_TEXT_LENGTH, "response.reason")),
      searchResponse
  }
  if ("SELECT_OPTIONS" === action) {
    if (!("options" in request)) throw createPayloadError("SELECT_OPTIONS is not allowed on a start request");
    if (assertExactFields(
      response,
      ["action", "selected_values", "round_id", "selected_candidate_key"],
      "SELECT_OPTIONS response",
      ["action", "selected_values"]
    ),
      !Array.isArray(response.selected_values) || 1 !== response.selected_values.length)
      throw createPayloadError("SELECT_OPTIONS response.selected_values must contain exactly one item");
    let selectedText = assertBoundedString(
      response.selected_values[0],
      MAX_TEXT_LENGTH,
      "response.selected_values[0]"
    );
    if (Object.hasOwn(response, "round_id") || Object.hasOwn(response, "selected_candidate_key")) {
      let selectedRoundId = assertBoundedString(response.round_id, MAX_ID_LENGTH, "response.round_id"),
        selectedCandidateKey = assertBoundedString(
          response.selected_candidate_key,
          MAX_ID_LENGTH,
          "response.selected_candidate_key"
        ),
        candidateMatchedOptions = request.options.filter(option => option.candidate_key === selectedCandidateKey && option.text === selectedText);
      if (selectedRoundId !== request.round_id || 1 !== candidateMatchedOptions.length)
        throw createPayloadError("SELECT_OPTIONS must reference current round and candidate identity");
      return {
        action: "SELECT_OPTIONS",
        selected_values: [candidateMatchedOptions[0].text],
        round_id: selectedRoundId,
        selected_candidate_key: selectedCandidateKey
      }
    }
    let textMatchedOptions = request.options.filter(option => option.text === selectedText);
    if (0 === textMatchedOptions.length) throw createPayloadError("SELECT_OPTIONS must reference exact text from current options");
    if (1 !== new Set(textMatchedOptions.map(option => option.value)).size)
      throw createPayloadError("SELECT_OPTIONS text must identify one canonical native value");
    return { action: "SELECT_OPTIONS", selected_values: [textMatchedOptions[0].text] }
  }
  if ("RETURN_EMPTY" === action) {
    if (assertExactFields(response, ["action"], "RETURN_EMPTY response"),
      !("options" in request) && "school" !== request.field_type)
      throw createPayloadError("RETURN_EMPTY is not allowed on a start request");
    return { action: "RETURN_EMPTY" }
  }
  if ("RETRYABLE_FAILURE" === action) {
    assertExactFields(
      response,
      ["action", "failure_code", "diagnostic_id", "retry_after_ms", "retryable"],
      "RETRYABLE_FAILURE response",
      ["action"]
    );
    let hasFailureCode = Object.prototype.hasOwnProperty.call(response, "failure_code"),
      hasDiagnosticId = Object.prototype.hasOwnProperty.call(response, "diagnostic_id"),
      hasRetryAfterMs = Object.prototype.hasOwnProperty.call(response, "retry_after_ms"),
      hasRetryable = Object.hasOwn(response, "retryable");
    if (!hasFailureCode && !hasDiagnosticId && !hasRetryAfterMs && !hasRetryable) return { action: "RETRYABLE_FAILURE" };
    if (!hasFailureCode || !hasDiagnosticId)
      throw createPayloadError("RETRYABLE_FAILURE failure_code and diagnostic_id must be provided together");
    let failureCode = readDataProperty(response, "failure_code", "response.failure_code"),
      diagnosticId = readDataProperty(response, "diagnostic_id", "response.diagnostic_id");
    if ("string" != typeof failureCode || !FAILURE_CODES.has(failureCode)) throw createPayloadError("RETRYABLE_FAILURE failure_code is unsupported");
    if ("string" != typeof diagnosticId || !UUID_PATTERN.test(diagnosticId))
      throw createPayloadError("RETRYABLE_FAILURE diagnostic_id must be a canonical lowercase UUID");
    let failureResponse = {
      action: "RETRYABLE_FAILURE",
      failure_code: failureCode,
      diagnostic_id: diagnosticId
    };
    if (hasRetryable) {
      let isRetryableFailureCode = [
        "CLIENT_SEARCH_PENDING", "CLIENT_SEARCH_TRANSIENT_ERROR", "MODEL_CALL_FAILED", "MODEL_RETRYABLE",
        "SESSION_STORE_FAILED"
      ].includes(failureCode);
      if ("boolean" != typeof response.retryable
        || response.retryable !== isRetryableFailureCode
        || !response.retryable && hasRetryAfterMs)
        throw createPayloadError("RETRYABLE_FAILURE retryable must match failure_code and backoff policy");
      failureResponse.retryable = response.retryable
    }
    if (hasRetryAfterMs) {
      let retryAfterMs = readDataProperty(response, "retry_after_ms", "response.retry_after_ms");
      if ("number" != typeof retryAfterMs
        || !Number.isSafeInteger(retryAfterMs)
        || retryAfterMs < 0
        || retryAfterMs > MAX_RETRY_AFTER_MS)
        throw createPayloadError(`RETRYABLE_FAILURE retry_after_ms must be an integer between 0 and ${MAX_RETRY_AFTER_MS}`);
      failureResponse.retry_after_ms = retryAfterMs
    }
    return failureResponse
  }
  throw createPayloadError("response.action is unsupported")
}
function validateAutofillClientSearchStepResponse(response, request) {
  let normalizedRequest = normalizeAutofillClientSearchStepRequest(request);
  return validateStepResponse(response, normalizedRequest)
}
async function fetchAutofillClientSearchStep(request) {
  let responseBody;
  let normalizedRequest = normalizeAutofillClientSearchStepRequest(request),
    response = await fetch(`${_envResolver.API_DOMAIN}/dd/autofill/autofill-option-resolve/client-search-step`, {
      credentials: "include",
      method: "POST",
      headers: {
        accept: "*/*",
        "cache-control": "no-cache",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(normalizedRequest)
    });
  if (!response.ok)
    throw Error(`Failed to resolve autofill client-search step: ${response.status} ${response.statusText}`);
  try {
    responseBody = await response.json()
  } catch {
    throw Error("Failed to parse autofill client-search response")
  }
  if (assertPlainObject(responseBody, "Swan response"),
    !Object.prototype.hasOwnProperty.call(responseBody, "success")
      || true !== responseBody.success
      || !Object.prototype.hasOwnProperty.call(responseBody, "result"))
    throw createPayloadError("Swan response does not contain a successful result");
  return validateAutofillClientSearchStepResponse(responseBody.result, normalizedRequest)
}
