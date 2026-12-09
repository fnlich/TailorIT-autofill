let invocationCounter = 0;
export function createAutofillInvocation(source) {
  const requestedAt = Date.now();
  return {
    source,
    requestedAt,
    requestId: `${requestedAt}:${++invocationCounter}`
  };
}
