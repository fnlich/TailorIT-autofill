var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function cloneWorkdayEducationRecords(records) {
  return records.map(record => record ? {
    ...record,
    ...Array.isArray(record.operation) ? { operation: [...record.operation] } : {}
  } : record)
}
async function runDeferredWorkdayEducationResolve({
  fallbackValue: fallbackValue,
  startResolve: startResolve,
  fillIndependentFields: fillIndependentFields,
  checkpoint: checkpoint,
  fillEducation: fillEducation,
  onResolveSettled: onResolveSettled
}) {
  let resolvePromise;
  let startTime = Date.now();
  try {
    resolvePromise = Promise.resolve(startResolve())
      .then(
        resolvedValue => ({ value: resolvedValue, failed: false, errorName: null }),
        resolveError => ({
          value: fallbackValue,
          failed: true,
          errorName: resolveError instanceof Error ? resolveError.name : typeof resolveError
        })
      )
  } catch (error) {
    resolvePromise = Promise.resolve({
      value: fallbackValue,
      failed: true,
      errorName: error instanceof Error ? error.name : typeof error
    })
  }
  await fillIndependentFields();
  let resolveOutcome = await resolvePromise;
  checkpoint(),
    onResolveSettled?.({
      failed: resolveOutcome.failed,
      elapsedMs: Date.now() - startTime,
      errorName: resolveOutcome.errorName
    }),
    await fillEducation(resolveOutcome.value)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "cloneWorkdayEducationRecords",
    () => cloneWorkdayEducationRecords
  ),
  parcelHelpers.export(
    exports,
    "runDeferredWorkdayEducationResolve",
    () => runDeferredWorkdayEducationResolve
  )
