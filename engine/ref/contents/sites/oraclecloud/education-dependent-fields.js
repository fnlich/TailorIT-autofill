var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function selectOracleEducationDependentAnswer(answers, index, schoolName) {
  let indexedAnswers = answers.filter(entry => entry?.index === index),
    answer = 1 === indexedAnswers.length
      ? indexedAnswers[0]
      : indexedAnswers.length > 1 ? null : answers[index]?.index == null ? answers[index] : null;
  if (!answer) return null;
  let normalize = value => String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase(),
    answerSchool = answer.rawSchool || answer.School || answer.organization;
  return schoolName && answerSchool && normalize(schoolName) !== normalize(answerSchool) ? null : answer
}
async function fillOracleEducationDependentFields(rule, record, deps) {
  let currentRule = rule,
    currentRecord = { ...record },
    stableRounds = 0,
    fillRounds = 0;
  for (let round = 0; round < 8; round++) {
    await deps.settle();
    let newFields = await deps.readNewFields(currentRule);
    if (!newFields) return {
      ready: false,
      rule: currentRule,
      record: currentRecord,
      reason: "editor-changed"
    };
    let knownLabels = new Set((currentRule.children || []).map(child => child.label)),
      addedFields = newFields.filter(field => !knownLabels.has(field.label));
    if (!addedFields.length) {
      if (++stableRounds >= 2) return { ready: true, rule: currentRule, record: currentRecord };
      continue
    }
    stableRounds = 0;
    let children = [...currentRule.children || [], ...addedFields];
    currentRule = {
      ...currentRule,
      children: children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        required: child.required,
        ...child.description ? { description: child.description } : {},
        options: child.options
      }))
    };
    let requiredFields = addedFields.filter(addedField => addedField.required);
    if (!requiredFields.length) continue;
    if (++fillRounds > 3) break;
    let resolvedAnswers = await deps.resolve(requiredFields);
    for (let requiredField of requiredFields)
      currentRecord[requiredField.label] = resolvedAnswers?.[requiredField.label];
    let isFilled = await deps.fill(currentRule, currentRecord, requiredFields),
      hasValue = value => Array.isArray(value)
        ? value.length > 0 && value.every(entry => "string" == typeof entry && !!entry.trim())
        : "string" == typeof value && !!value.trim();
    if (!isFilled || !requiredFields.every(requiredChild => hasValue(currentRecord[requiredChild.label])))
      return {
        ready: false,
        rule: currentRule,
        record: currentRecord,
        reason: "dependent-field-unfilled"
      }
  }
  return { ready: false, rule: currentRule, record: currentRecord, reason: "round-limit" }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "selectOracleEducationDependentAnswer",
    () => selectOracleEducationDependentAnswer
  ),
  parcelHelpers.export(
    exports,
    "fillOracleEducationDependentFields",
    () => fillOracleEducationDependentFields
  )
