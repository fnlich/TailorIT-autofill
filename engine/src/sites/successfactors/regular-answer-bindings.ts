import { isMatched } from "../../fill/methods/answer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { formatFieldLabelForDisplay } from "../../utils/field-label";
import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
const bindingMetadata = new WeakMap();
function isSameLabel(left, right) {
  const getSymbols = text => (text.normalize("NFKC").match(/[+#$\u20ac\u00a3\u00a5%]/g) || []).join("");
  return isMatched(left, right) && getSymbols(left) === getSymbols(right);
}
function isRegularRule(rule) {
  return rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && rule.type !== FIELD_TYPE.SECTION;
}
export function getSuccessFactorsRegularControl(rule) {
  const control = rule.type === FIELD_TYPE.RADIOGROUP ? rule.$radioParent : rule.$input;
  return control && !Array.isArray(control) && typeof control.closest === "function" ? control : null;
}
function normalizeScalarAnswer(value) {
  if (typeof value !== "string" && typeof value !== "boolean" && !(typeof value === "number" && Number.isFinite(value))) return null;
  const text = String(value).trim();
  return text || null;
}
function normalizeAnswerForRule(rule, value) {
  if (!Array.isArray(value)) return normalizeScalarAnswer(value);
  if (rule.type === FIELD_TYPE.MULTI_SELECT) {
    const values = value.map(normalizeScalarAnswer);
    return values.length > 0 && values.every(normalized => normalized !== null) ? values : null;
  }
  return value.length === 1 ? normalizeScalarAnswer(value[0]) : null;
}
function lookupRecordValue(label, record) {
  if (Object.prototype.hasOwnProperty.call(record, label)) return record[label];
  const matchingKeys = Object.keys(record).filter(key => isSameLabel(label, key));
  return matchingKeys.length === 1 ? record[matchingKeys[0]] : undefined;
}
function pairRepeatedFillData(members, fillDataList) {
  const matchingEntries = fillDataList.filter(candidate => typeof candidate?.name === "string" && isSameLabel(members[0].rule.label, candidate.name));
  if (matchingEntries.length !== members.length) return null;
  const hasElementIndex = item => Object.prototype.hasOwnProperty.call(item, "elementIndex");
  const assignments = new Map();
  if (fillDataList.some(fillData => fillData && hasElementIndex(fillData))) {
    for (const fillEntry of matchingEntries) {
      if (!hasElementIndex(fillEntry) || !Number.isInteger(fillEntry.elementIndex)) return null;
      const matchedMember = members.find(candidateMember => candidateMember.index === fillEntry.elementIndex);
      if (!matchedMember || assignments.has(matchedMember) || formatFieldLabelForDisplay(fillEntry.name) !== formatFieldLabelForDisplay(matchedMember.rule.label)) return null;
      assignments.set(matchedMember, fillEntry);
    }
    if (fillDataList.some(fillItem => fillItem && members.some(groupMember => groupMember.index === fillItem.elementIndex) && !matchingEntries.includes(fillItem))) return null;
  } else for (const [position, member] of members.entries()) {
    const pairedEntry = matchingEntries[position];
    if (formatFieldLabelForDisplay(pairedEntry.name) !== formatFieldLabelForDisplay(member.rule.label)) return null;
    assignments.set(member, pairedEntry);
  }
  return assignments.size === members.length ? assignments : null;
}
export function buildSuccessFactorsRegularAnswerBindings(rules, answers) {
  const bindings = new Map();
  const regularRecord = answers.regular && typeof answers.regular === "object" && !Array.isArray(answers.regular) ? answers.regular : {};
  const fillDataList = Array.isArray(answers.fillDataList) ? answers.fillDataList : [];
  const nestedControls = new Set();
  const collectNestedControls = ruleNode => {
    const control = getSuccessFactorsRegularControl(ruleNode);
    for (const child of (control && nestedControls.add(control), ruleNode.children || [])) collectNestedControls(child);
  };
  for (const containerRule of rules) if (!isRegularRule(containerRule)) collectNestedControls(containerRule);
  const candidates = [];
  for (const [ruleIndex, rule] of rules.entries()) {
    const control = getSuccessFactorsRegularControl(rule);
    if (isRegularRule(rule) && (!control || !nestedControls.has(control)) && typeof rule.label === "string" && rule.label.trim()) candidates.push({
      rule,
      index: ruleIndex,
      input: control
    });
  }
  const labelGroups = [];
  for (const candidate of candidates) {
    const matchingGroup = labelGroups.find(existingGroup => isSameLabel(existingGroup[0].rule.label, candidate.rule.label));
    if (matchingGroup) matchingGroup.push(candidate);else labelGroups.push([candidate]);
  }
  for (const group of labelGroups) {
    const isRepeated = group.length > 1;
    const repeatedAssignments = isRepeated ? pairRepeatedFillData(group, fillDataList) : null;
    const baseRecord = isRepeated ? Object.fromEntries(Object.entries(regularRecord).filter(([key]) => !isSameLabel(group[0].rule.label, key))) : regularRecord;
    for (const [position, member] of group.entries()) {
      const {
        rule: memberRule,
        input,
        index: requestIndex
      } = member;
      if (!input) continue;
      const form = getSuccessFactorsControlForm(input);
      const owner = getSuccessFactorsControlOwner(input);
      const ownerDocument = input.ownerDocument;
      const originalValue = isRepeated ? repeatedAssignments?.get(member)?.value : lookupRecordValue(memberRule.label, regularRecord);
      const requestRule = {
        ...memberRule,
        ...(Array.isArray(memberRule.options) ? {
          options: [...memberRule.options]
        } : {})
      };
      if (Array.isArray(requestRule.options)) Object.freeze(requestRule.options);
      Object.freeze(requestRule);
      const binding = {
        record: isRepeated ? {
          ...baseRecord,
          [memberRule.label]: normalizeAnswerForRule(memberRule, repeatedAssignments?.get(member)?.value)
        } : regularRecord,
        requestRule,
        requestIndex,
        progressLabel: isRepeated ? `${formatFieldLabelForDisplay(memberRule.label)} (${position + 1})` : memberRule.label,
        form,
        owner,
        originalValue: Array.isArray(originalValue) ? [...originalValue] : originalValue
      };
      bindingMetadata.set(binding, {
        document: ownerDocument,
        label: formatFieldLabelForDisplay(memberRule.label),
        valid: !!ownerDocument && !!form && !!owner && input.isConnected === true && form.isConnected === true && owner.isConnected === true && form.ownerDocument === ownerDocument && owner.ownerDocument === ownerDocument && candidates.filter(entry => entry.input === input).length === 1
      });
      bindings.set(input, binding);
    }
  }
  return bindings;
}
function getValidBinding(rule, bindings) {
  const control = getSuccessFactorsRegularControl(rule);
  const binding = control ? bindings.get(control) : undefined;
  if (!control || !binding || !isRegularRule(rule)) return null;
  const metadata = bindingMetadata.get(binding);
  return metadata?.valid && binding.form && binding.owner && formatFieldLabelForDisplay(rule.label) === metadata.label && control.isConnected === true && control.ownerDocument === metadata.document && binding.form.isConnected === true && binding.owner.isConnected === true && binding.form.ownerDocument === metadata.document && binding.owner.ownerDocument === metadata.document && getSuccessFactorsControlForm(control) === binding.form && getSuccessFactorsControlOwner(control) === binding.owner ? binding : null;
}
export function getSuccessFactorsBoundAnswerRecord(rule, bindings) {
  return getValidBinding(rule, bindings)?.record ?? null;
}
export function getSuccessFactorsBoundProgressLabel(rule, bindings) {
  return getValidBinding(rule, bindings)?.progressLabel ?? null;
}
