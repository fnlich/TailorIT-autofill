export function cloneWorkdayEducationRecords(records) {
  return records.map(record => record ? {
    ...record,
    ...(Array.isArray(record.operation) ? {
      operation: [...record.operation]
    } : {})
  } : record);
}
export async function runDeferredWorkdayEducationResolve({
  fallbackValue,
  startResolve,
  fillIndependentFields,
  checkpoint,
  fillEducation,
  onResolveSettled
}) {
  let resolvePromise;
  const startTime = Date.now();
  try {
    resolvePromise = Promise.resolve(startResolve()).then(resolvedValue => ({
      value: resolvedValue,
      failed: false,
      errorName: null
    }), resolveError => ({
      value: fallbackValue,
      failed: true,
      errorName: resolveError instanceof Error ? resolveError.name : typeof resolveError
    }));
  } catch (error) {
    resolvePromise = Promise.resolve({
      value: fallbackValue,
      failed: true,
      errorName: error instanceof Error ? error.name : typeof error
    });
  }
  await fillIndependentFields();
  const resolveOutcome = await resolvePromise;
  checkpoint();
  onResolveSettled?.({
    failed: resolveOutcome.failed,
    elapsedMs: Date.now() - startTime,
    errorName: resolveOutcome.errorName
  });
  await fillEducation(resolveOutcome.value);
}
