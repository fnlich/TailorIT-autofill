import { checkpoint, CancelledError, SkippedError } from "../fill/methods/cancellation";
import { requestClientSearchWithExecution, executionRequest } from "./client-search-execution";
// 2026-12-16 (TailorIT, engine/README.md "Changes since v4.0"; the owner, on Paylocity's Address Line 1 left empty: "You
// can refer this image and refer-source code"): the first request also names the longest search this filler types
// (`max_query_length`) and, where the filler gives them, the address's street and city (`address`). The reference's
// backend chose a search within the length itself ("<street>, <city>" on Paylocity); the worker (src/background/engine/
// search.ts createClientSearch) names none longer, and on an address it starts with "<street>, <city>". Before, its
// first search was the whole address with its state, postal code and country, past Paylocity's 40 characters, and the
// search ended at once ("invalid-search" below), nothing typed.
export async function resolveAddressClientSearch(originalAddress, {
  source,
  maxQueryLength,
  address
}: {
  source: string;
  maxQueryLength: number;
  address?: {
    street: string;
    city: string;
  };
}, handlers) {
  let rounds = 0;
  const fail = reason => ({
    success: false,
    rounds,
    reason
  });
  if (!originalAddress.trim() || originalAddress.length > 512) return fail("missing-original-address");
  let request: any = {
    source,
    field_type: "location",
    question: "What is your street address?",
    original_answer: originalAddress,
    ...(Number.isInteger(maxQueryLength) && maxQueryLength > 0 ? {
      max_query_length: maxQueryLength
    } : {}),
    ...(address?.street?.trim() ? {
      address: {
        street: address.street.trim(),
        city: address.city?.trim() ?? ""
      }
    } : {})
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
        requestStep: handlers.requestStep,
        readCurrentCandidates: () => handlers.readCurrent(currentSearchInput)
      });
      checkpoint();
      request = execution.request;
      if ("options" in request) options = request.options;
      const response = execution.response;
      if (response.action === "REQUEST_SEARCH") {
        if (rounds === 5) return fail("round-limit");
        const normalizedQuery = response.search_input?.trim().toLowerCase().replace(/\s+/g, " ");
        if (!normalizedQuery || response.search_input.length > maxQueryLength || !response.resolve_session_id?.trim() || resolveSessionId && resolveSessionId !== response.resolve_session_id || !response.round_id?.trim() || seenQueries.has(normalizedQuery) || seenRoundIds.has(response.round_id)) return fail("invalid-search");
        resolveSessionId = response.resolve_session_id;
        currentSearchInput = response.search_input;
        seenQueries.add(normalizedQuery);
        seenRoundIds.add(response.round_id);
        const captureResult = await handlers.capture(currentSearchInput);
        checkpoint();
        rounds++;
        if (captureResult.status === "failed") return fail("search-failed");
        request = executionRequest(resolveSessionId, response.round_id, captureResult);
      } else {
        if (response.action !== "SELECT_OPTIONS") return fail(response.action === "RETURN_EMPTY" ? "no-matching-address" : "resolver-unavailable");
        if (!rounds || response.selected_values.length !== 1) return fail("invalid-selection");
        const matchedOptions = options.filter(option => option.text === response.selected_values[0] && (!response.selected_candidate_key || option.candidate_key === response.selected_candidate_key));
        if (matchedOptions.length !== 1) return fail("invalid-selection");
        if (!(await handlers.commit(matchedOptions[0]))) return fail("commit-failed");
        return {
          success: true,
          rounds,
          selected: matchedOptions[0]
        };
      }
    }
    return fail("round-limit");
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    return fail("resolver-unavailable");
  }
}
