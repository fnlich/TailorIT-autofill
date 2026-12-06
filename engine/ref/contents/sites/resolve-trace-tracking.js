var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function cloneAutofillOperation(operation) {
  return operation
    ? {
      ...operation,
      search_request_schema: {
        ...operation.search_request_schema,
        headers: { ...operation.search_request_schema.headers },
        params: operation.search_request_schema.params.map(param => ({ ...param }))
      }
    }
    : null
}
function cloneAutofillOperationCommon(operation) {
  let clonedOperation = cloneAutofillOperation(operation);
  if (!clonedOperation) return null;
  let{ original_answer: _originalAnswer, ...commonOperation } = clonedOperation,
    { headers: _headers, ...searchRequestSchema } = commonOperation.search_request_schema;
  return { ...commonOperation, search_request_schema: searchRequestSchema }
}
function buildResolveTraceField(fieldType, operation, value) {
  let commonOperation = cloneAutofillOperationCommon(operation);
  if (!commonOperation) return null;
  let resultValue = String(value ?? "");
  return {
    fieldType: fieldType,
    request: {
      ...commonOperation,
      original_answer: String(operation?.original_answer ?? "")
    },
    result: { value: resultValue, selected_values: resultValue ? [resultValue] : [] }
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "cloneAutofillOperation", () => cloneAutofillOperation),
  parcelHelpers.export(
    exports,
    "cloneAutofillOperationCommon",
    () => cloneAutofillOperationCommon
  ),
  parcelHelpers.export(exports, "buildResolveTraceField", () => buildResolveTraceField)
