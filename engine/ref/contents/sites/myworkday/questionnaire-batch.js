var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildQuestionnaireBatchTasks",
    () => buildQuestionnaireBatchTasks
  );
var _cancellation = require("../../methods/cancellation");
function buildQuestionnaireBatchTasks(fields, adapter) {
  let runField = async(field, preparedCommit) => {
      try {
        (0, _cancellation.checkpoint)()
      } catch (error) {
        if (!(error instanceof _cancellation.SkippedError)) throw error;
        adapter.markSkipped(field);
        return
      }
      await adapter.run(field, preparedCommit)
    },
    tasks = [];
  for (let end = 0; end < fields.length;) {
    let start = end++;
    if (adapter.isEligible(fields[start])) for (; end < fields.length && adapter.isEligible(fields[end]);) end++;
    let batchFields = fields.slice(start, end);
    if (batchFields.length < 2) {
      tasks.push(() => runField(batchFields[0]));
      continue
    }
    tasks.push(async() => {
      let preparedCommits = new Map, skippedFields = new Set;
      try {
        let initialSchema = adapter.schema();
        for (let field of batchFields) {
          if (adapter.schema() !== initialSchema) break;
          try {
            let prepareResult = await (0, _cancellation.withSkip)(async() => {
              (0, _cancellation.updateCurrentField)(field.label),
                (0, _cancellation.checkpoint)();
              let commit = await adapter.prepare(field);
              return null !== commit && preparedCommits.set(field, commit), commit
            });
            if (null === prepareResult || adapter.schema() !== initialSchema) break
          } catch (error) {
            if (error instanceof _cancellation.CancelledError) throw error;
            error instanceof _cancellation.SkippedError && (skippedFields.add(field), adapter.markSkipped(field));
            break
          } finally {
            (0, _cancellation.updateCurrentField)(null)
          }
        }
        for (let pendingField of batchFields)
          skippedFields.has(pendingField) || await runField(pendingField, preparedCommits.get(pendingField))
      } finally {
        for (let preparedCommit of preparedCommits.values()) adapter.dispose?.(preparedCommit)
      }
    })
  }
  return tasks
}
