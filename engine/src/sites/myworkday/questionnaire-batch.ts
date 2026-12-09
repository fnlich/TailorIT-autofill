import { checkpoint, SkippedError, withSkip, updateCurrentField, CancelledError } from "../../fill/methods/cancellation";
export function buildQuestionnaireBatchTasks(fields, adapter) {
  const runField = async (field, preparedCommit?) => {
    try {
      checkpoint();
    } catch (error) {
      if (!(error instanceof SkippedError)) throw error;
      adapter.markSkipped(field);
      return;
    }
    await adapter.run(field, preparedCommit);
  };
  const tasks = [];
  for (let end = 0; end < fields.length;) {
    const start = end++;
    if (adapter.isEligible(fields[start])) while (end < fields.length && adapter.isEligible(fields[end])) end++;
    const batchFields = fields.slice(start, end);
    if (batchFields.length < 2) {
      tasks.push(() => runField(batchFields[0]));
      continue;
    }
    tasks.push(async () => {
      const preparedCommits = new Map();
      const skippedFields = new Set();
      try {
        const initialSchema = adapter.schema();
        for (const field of batchFields) {
          if (adapter.schema() !== initialSchema) break;
          try {
            const prepareResult = await withSkip(async () => {
              updateCurrentField(field.label);
              checkpoint();
              const commit = await adapter.prepare(field);
              if (commit !== null) preparedCommits.set(field, commit);
              return commit;
            });
            if (prepareResult === null || adapter.schema() !== initialSchema) break;
          } catch (error) {
            if (error instanceof CancelledError) throw error;
            if (error instanceof SkippedError) {
              skippedFields.add(field);
              adapter.markSkipped(field);
            }
            break;
          } finally {
            updateCurrentField(null);
          }
        }
        for (const pendingField of batchFields) if (!skippedFields.has(pendingField)) await runField(pendingField, preparedCommits.get(pendingField));
      } finally {
        for (const preparedCommit of preparedCommits.values()) adapter.dispose?.(preparedCommit);
      }
    });
  }
  return tasks;
}
