var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function cloneSectionResultRow(row) {
  return {
    index: row.index,
    ...row.title ? { title: row.title } : {},
    ...row.subtitle ? { subtitle: row.subtitle } : {},
    status: row.status,
    fields: row.fields.map(field => ({
      label: field.label,
      ...field.value ? { value: field.value } : {},
      status: field.status,
      ..."boolean" == typeof field.required ? { required: field.required } : {}
    }))
  }
}
function mergeOracleSectionResult(previousResult, nextResult, indexOffset) {
  let offsetRows = nextResult.rows.map(row => ({ ...cloneSectionResultRow(row), index: row.index + indexOffset })),
    replacedIndexes = new Set(offsetRows.map(row => row.index)),
    retainedRows = (previousResult?.rows ?? []).filter(row => !replacedIndexes.has(row.index)).map(cloneSectionResultRow);
  return {
    type: nextResult.type,
    label: nextResult.label,
    rows: [...retainedRows, ...offsetRows].sort((rowA, rowB) => rowA.index - rowB.index)
  }
}
function markOracleSectionResultRowMissed(result, rowIndex) {
  return {
    type: result.type,
    label: result.label,
    rows: result.rows.map(row => row.index !== rowIndex
      ? cloneSectionResultRow(row)
      : {
        ...cloneSectionResultRow(row),
        status: "missed",
        fields: row.fields.map(field => ({
          label: field.label,
          ...field.value ? { value: field.value } : {},
          status: "skipped" === field.status ? "skipped" : "missed",
          ..."boolean" == typeof field.required ? { required: field.required } : {}
        }))
      })
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "mergeOracleSectionResult", () => mergeOracleSectionResult),
  parcelHelpers.export(
    exports,
    "markOracleSectionResultRowMissed",
    () => markOracleSectionResultRowMissed
  )
