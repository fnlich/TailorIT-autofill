export function selectOracleEducationDependentAnswer(answers, index, schoolName) {
  const indexedAnswers = answers.filter(entry => entry?.index === index);
  const answer = indexedAnswers.length === 1 ? indexedAnswers[0] : indexedAnswers.length > 1 ? null : answers[index]?.index == null ? answers[index] : null;
  if (!answer) return null;
  const normalize = value => String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
  const answerSchool = answer.rawSchool || answer.School || answer.organization;
  return schoolName && answerSchool && normalize(schoolName) !== normalize(answerSchool) ? null : answer;
}
export async function fillOracleEducationDependentFields(rule, record, deps) {
  let currentRule = rule;
  const currentRecord = {
    ...record
  };
  let stableRounds = 0;
  let fillRounds = 0;
  for (let round = 0; round < 8; round++) {
    await deps.settle();
    const newFields = await deps.readNewFields(currentRule);
    if (!newFields) return {
      ready: false,
      rule: currentRule,
      record: currentRecord,
      reason: "editor-changed"
    };
    const knownLabels = new Set((currentRule.children || []).map(child => child.label));
    const addedFields = newFields.filter(field => !knownLabels.has(field.label));
    if (!addedFields.length) {
      if (++stableRounds >= 2) return {
        ready: true,
        rule: currentRule,
        record: currentRecord
      };
      continue;
    }
    stableRounds = 0;
    const children = [...(currentRule.children || []), ...addedFields];
    currentRule = {
      ...currentRule,
      children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        required: child.required,
        ...(child.description ? {
          description: child.description
        } : {}),
        options: child.options
      }))
    };
    const requiredFields = addedFields.filter(addedField => addedField.required);
    if (!requiredFields.length) continue;
    if (++fillRounds > 3) break;
    const resolvedAnswers = await deps.resolve(requiredFields);
    for (const requiredField of requiredFields) currentRecord[requiredField.label] = resolvedAnswers?.[requiredField.label];
    const isFilled = await deps.fill(currentRule, currentRecord, requiredFields);
    const hasValue = value => Array.isArray(value) ? value.length > 0 && value.every(entry => typeof entry === "string" && !!entry.trim()) : typeof value === "string" && !!value.trim();
    if (!isFilled || !requiredFields.every(requiredChild => hasValue(currentRecord[requiredChild.label]))) return {
      ready: false,
      rule: currentRule,
      record: currentRecord,
      reason: "dependent-field-unfilled"
    };
  }
  return {
    ready: false,
    rule: currentRule,
    record: currentRecord,
    reason: "round-limit"
  };
}
