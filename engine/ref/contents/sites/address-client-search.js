var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveAddressClientSearch", () => resolveAddressClientSearch);
var _cancellation = require("~contents/methods/cancellation"),
  _clientSearchExecution = require("./client-search-execution");
async function resolveAddressClientSearch(originalAddress, { source: source, maxQueryLength: maxQueryLength }, handlers) {
  let rounds = 0,
    fail = reason => ({ success: false, rounds: rounds, reason: reason });
  if (!originalAddress.trim() || originalAddress.length > 512) return fail("missing-original-address");
  let request = {
      source: source,
      field_type: "location",
      question: "What is your street address?",
      original_answer: originalAddress
    },
    resolveSessionId = "",
    currentSearchInput = "",
    seenQueries = new Set,
    seenRoundIds = new Set,
    options = [];
  try {
    for (let i = 0; i <= 5; i++) {
      (0, _cancellation.checkpoint)();
      let execution = await (0, _clientSearchExecution.requestClientSearchWithExecution)(request, {
        requestStep: handlers.requestStep,
        readCurrentCandidates: () => handlers.readCurrent(currentSearchInput)
      });
      (0, _cancellation.checkpoint)(),
        request = execution.request,
        "options" in request && (options = request.options);
      let response = execution.response;
      if ("REQUEST_SEARCH" === response.action) {
        if (5 === rounds) return fail("round-limit");
        let normalizedQuery = response.search_input?.trim().toLowerCase().replace(/\s+/g, " ");
        if (!normalizedQuery
          || response.search_input.length > maxQueryLength
          || !response.resolve_session_id?.trim()
          || resolveSessionId && resolveSessionId !== response.resolve_session_id
          || !response.round_id?.trim()
          || seenQueries.has(normalizedQuery)
          || seenRoundIds.has(response.round_id))
          return fail("invalid-search");
        resolveSessionId = response.resolve_session_id,
          currentSearchInput = response.search_input,
          seenQueries.add(normalizedQuery),
          seenRoundIds.add(response.round_id);
        let captureResult = await handlers.capture(currentSearchInput);
        if ((0, _cancellation.checkpoint)(),
          rounds++,
          "failed" === captureResult.status) return fail("search-failed");
        request = (0, _clientSearchExecution.executionRequest)(
          resolveSessionId,
          response.round_id,
          captureResult
        )
      } else {
        if ("SELECT_OPTIONS" !== response.action)
          return fail("RETURN_EMPTY" === response.action ? "no-matching-address" : "resolver-unavailable");
        if (!rounds || 1 !== response.selected_values.length) return fail("invalid-selection");
        let matchedOptions = options.filter(option => option.text === response.selected_values[0]
          && (!response.selected_candidate_key || option.candidate_key === response.selected_candidate_key));
        if (1 !== matchedOptions.length) return fail("invalid-selection");
        if (!await handlers.commit(matchedOptions[0])) return fail("commit-failed");
        return { success: true, rounds: rounds, selected: matchedOptions[0] }
      }
    }
    return fail("round-limit")
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    return fail("resolver-unavailable")
  }
}
