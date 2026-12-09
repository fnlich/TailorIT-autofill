function cloneSectionResultRow(row) {
  return {
    index: row.index,
    ...(row.title ? {
      title: row.title
    } : {}),
    ...(row.subtitle ? {
      subtitle: row.subtitle
    } : {}),
    status: row.status,
    fields: row.fields.map(field => ({
      label: field.label,
      ...(field.value ? {
        value: field.value
      } : {}),
      status: field.status,
      ...(typeof field.required === "boolean" ? {
        required: field.required
      } : {})
    }))
  };
}
export function mergeOracleSectionResult(previousResult, nextResult, indexOffset) {
  const offsetRows = nextResult.rows.map(row => ({
    ...cloneSectionResultRow(row),
    index: row.index + indexOffset
  }));
  const replacedIndexes = new Set(offsetRows.map(row => row.index));
  const retainedRows = (previousResult?.rows ?? []).filter(row => !replacedIndexes.has(row.index)).map(cloneSectionResultRow);
  return {
    type: nextResult.type,
    label: nextResult.label,
    rows: [...retainedRows, ...offsetRows].sort((rowA, rowB) => rowA.index - rowB.index)
  };
}
export function markOracleSectionResultRowMissed(result, rowIndex) {
  return {
    type: result.type,
    label: result.label,
    rows: result.rows.map(row => row.index !== rowIndex ? cloneSectionResultRow(row) : {
      ...cloneSectionResultRow(row),
      status: "missed",
      fields: row.fields.map(field => ({
        label: field.label,
        ...(field.value ? {
          value: field.value
        } : {}),
        status: field.status === "skipped" ? "skipped" : "missed",
        ...(typeof field.required === "boolean" ? {
          required: field.required
        } : {})
      }))
    })
  };
}
