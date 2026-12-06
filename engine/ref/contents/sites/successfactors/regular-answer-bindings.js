var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsRegularControl",
    () => getSuccessFactorsRegularControl
  ),
  parcelHelpers.export(
    exports,
    "buildSuccessFactorsRegularAnswerBindings",
    () => buildSuccessFactorsRegularAnswerBindings
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsBoundAnswerRecord",
    () => getSuccessFactorsBoundAnswerRecord
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsBoundProgressLabel",
    () => getSuccessFactorsBoundProgressLabel
  );
var _answer = require("~contents/methods/answer"),
  _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel"),
  _controlOwner = require("./control-owner");
let bindingMetadata = new WeakMap;
function isSameLabel(left, right) {
  let getSymbols = text => (text.normalize("NFKC").match(/[+#$\u20ac\u00a3\u00a5%]/g) || []).join("");
  return (0, _answer.isMatched)(left, right) && getSymbols(left) === getSymbols(right)
}
function isRegularRule(rule) {
  return rule.type !== _enums.FIELD_TYPE.EDUCATION
    && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
    && rule.type !== _enums.FIELD_TYPE.SECTION
}
function getSuccessFactorsRegularControl(rule) {
  let control = rule.type === _enums.FIELD_TYPE.RADIOGROUP ? rule.$radioParent : rule.$input;
  return control && !Array.isArray(control) && "function" == typeof control.closest ? control : null
}
function normalizeScalarAnswer(value) {
  if ("string" != typeof value && "boolean" != typeof value && !("number" == typeof value && Number.isFinite(value)))
    return null;
  let text = String(value).trim();
  return text || null
}
function normalizeAnswerForRule(rule, value) {
  if (!Array.isArray(value)) return normalizeScalarAnswer(value);
  if (rule.type === _enums.FIELD_TYPE.MULTI_SELECT) {
    let values = value.map(normalizeScalarAnswer);
    return values.length > 0 && values.every(normalized => null !== normalized) ? values : null
  }
  return 1 === value.length ? normalizeScalarAnswer(value[0]) : null
}
function lookupRecordValue(label, record) {
  if (Object.prototype.hasOwnProperty.call(record, label)) return record[label];
  let matchingKeys = Object.keys(record).filter(key => isSameLabel(label, key));
  return 1 === matchingKeys.length ? record[matchingKeys[0]] : undefined
}
function pairRepeatedFillData(members, fillDataList) {
  let matchingEntries = fillDataList.filter(candidate => "string" == typeof candidate?.name && isSameLabel(members[0].rule.label, candidate.name));
  if (matchingEntries.length !== members.length) return null;
  let hasElementIndex = item => Object.prototype.hasOwnProperty.call(item, "elementIndex"),
    assignments = new Map;
  if (fillDataList.some(fillData => fillData && hasElementIndex(fillData))) {
    for (let fillEntry of matchingEntries) {
      if (!hasElementIndex(fillEntry) || !Number.isInteger(fillEntry.elementIndex)) return null;
      let matchedMember = members.find(candidateMember => candidateMember.index === fillEntry.elementIndex);
      if (!matchedMember
        || assignments.has(matchedMember)
        || (0, _fieldLabel.formatFieldLabelForDisplay)(fillEntry.name) !== (0, _fieldLabel.formatFieldLabelForDisplay)(matchedMember.rule.label))
        return null;
      assignments.set(matchedMember, fillEntry)
    }
    if (fillDataList.some(fillItem => fillItem
      && members.some(groupMember => groupMember.index === fillItem.elementIndex)
      && !matchingEntries.includes(fillItem))) return null
  } else
    for (let[position, member]of members.entries()) {
      let pairedEntry = matchingEntries[position];
      if ((0, _fieldLabel.formatFieldLabelForDisplay)(pairedEntry.name) !== (0, _fieldLabel.formatFieldLabelForDisplay)(member.rule.label))
        return null;
      assignments.set(member, pairedEntry)
    }
  return assignments.size === members.length ? assignments : null
}
function buildSuccessFactorsRegularAnswerBindings(rules, answers) {
  let bindings = new Map,
    regularRecord = answers.regular && "object" == typeof answers.regular && !Array.isArray(answers.regular) ? answers.regular : {},
    fillDataList = Array.isArray(answers.fillDataList) ? answers.fillDataList : [],
    nestedControls = new Set,
    collectNestedControls = ruleNode => {
      let control = getSuccessFactorsRegularControl(ruleNode);
      for (let child of (control && nestedControls.add(control), ruleNode.children || []))
        collectNestedControls(child)
    };
  for (let containerRule of rules)
    isRegularRule(containerRule) || collectNestedControls(containerRule);
  let candidates = [];
  for (let[ruleIndex, rule]of rules.entries()) {
    let control = getSuccessFactorsRegularControl(rule);
    isRegularRule(rule)
      && (!control || !nestedControls.has(control))
      && "string" == typeof rule.label
      && rule.label.trim()
      && candidates.push({ rule: rule, index: ruleIndex, input: control })
  }
  let labelGroups = [];
  for (let candidate of candidates) {
    let matchingGroup = labelGroups.find(existingGroup => isSameLabel(existingGroup[0].rule.label, candidate.rule.label));
    matchingGroup ? matchingGroup.push(candidate) : labelGroups.push([candidate])
  }
  for (let group of labelGroups) {
    let isRepeated = group.length > 1,
      repeatedAssignments = isRepeated ? pairRepeatedFillData(group, fillDataList) : null,
      baseRecord = isRepeated
        ? Object.fromEntries(Object.entries(regularRecord).filter(([key]) => !isSameLabel(group[0].rule.label, key)))
        : regularRecord;
    for (let[position, member]of group.entries()) {
      let{ rule: memberRule, input: input, index: requestIndex } = member;
      if (!input) continue;
      let form = (0, _controlOwner.getSuccessFactorsControlForm)(input),
        owner = (0, _controlOwner.getSuccessFactorsControlOwner)(input),
        ownerDocument = input.ownerDocument,
        originalValue = isRepeated ? repeatedAssignments?.get(member)?.value : lookupRecordValue(memberRule.label, regularRecord),
        requestRule = {
          ...memberRule,
          ...Array.isArray(memberRule.options) ? { options: [...memberRule.options] } : {}
        };
      Array.isArray(requestRule.options) && Object.freeze(requestRule.options),
        Object.freeze(requestRule);
      let binding = {
        record: isRepeated
          ? {
            ...baseRecord,
            [memberRule.label]: normalizeAnswerForRule(memberRule, repeatedAssignments?.get(member)?.value)
          }
          : regularRecord,
        requestRule: requestRule,
        requestIndex: requestIndex,
        progressLabel: isRepeated ? `${(0, _fieldLabel.formatFieldLabelForDisplay)(memberRule.label)} (${position + 1})` : memberRule.label,
        form: form,
        owner: owner,
        originalValue: Array.isArray(originalValue) ? [...originalValue] : originalValue
      };
      bindingMetadata.set(binding, {
        document: ownerDocument,
        label: (0, _fieldLabel.formatFieldLabelForDisplay)(memberRule.label),
        valid: !!ownerDocument
          && !!form
          && !!owner
          && true === input.isConnected
          && true === form.isConnected
          && true === owner.isConnected
          && form.ownerDocument === ownerDocument
          && owner.ownerDocument === ownerDocument
          && 1 === candidates.filter(entry => entry.input === input).length
      }),
        bindings.set(input, binding)
    }
  }
  return bindings
}
function getValidBinding(rule, bindings) {
  let control = getSuccessFactorsRegularControl(rule),
    binding = control ? bindings.get(control) : undefined;
  if (!control || !binding || !isRegularRule(rule)) return null;
  let metadata = bindingMetadata.get(binding);
  return metadata?.valid
    && binding.form
    && binding.owner
    && (0, _fieldLabel.formatFieldLabelForDisplay)(rule.label) === metadata.label
    && true === control.isConnected
    && control.ownerDocument === metadata.document
    && true === binding.form.isConnected
    && true === binding.owner.isConnected
    && binding.form.ownerDocument === metadata.document
    && binding.owner.ownerDocument === metadata.document
    && (0, _controlOwner.getSuccessFactorsControlForm)(control) === binding.form
    && (0, _controlOwner.getSuccessFactorsControlOwner)(control) === binding.owner
    ? binding
    : null
}
function getSuccessFactorsBoundAnswerRecord(rule, bindings) {
  return getValidBinding(rule, bindings)?.record ?? null
}
function getSuccessFactorsBoundProgressLabel(rule, bindings) {
  return getValidBinding(rule, bindings)?.progressLabel ?? null
}
