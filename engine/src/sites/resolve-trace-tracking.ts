export function cloneAutofillOperation(operation) {
  return operation ? {
    ...operation,
    search_request_schema: {
      ...operation.search_request_schema,
      headers: {
        ...operation.search_request_schema.headers
      },
      params: operation.search_request_schema.params.map(param => ({
        ...param
      }))
    }
  } : null;
}
export function cloneAutofillOperationCommon(operation) {
  const clonedOperation = cloneAutofillOperation(operation);
  if (!clonedOperation) return null;
  const {
    original_answer: _originalAnswer,
    ...commonOperation
  } = clonedOperation;
  const {
    headers: _headers,
    ...searchRequestSchema
  } = commonOperation.search_request_schema;
  return {
    ...commonOperation,
    search_request_schema: searchRequestSchema
  };
}
export function buildResolveTraceField(fieldType, operation, value) {
  const commonOperation = cloneAutofillOperationCommon(operation);
  if (!commonOperation) return null;
  const resultValue = String(value ?? "");
  return {
    fieldType,
    request: {
      ...commonOperation,
      original_answer: String(operation?.original_answer ?? "")
    },
    result: {
      value: resultValue,
      selected_values: resultValue ? [resultValue] : []
    }
  };
}
