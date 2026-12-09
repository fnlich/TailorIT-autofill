import { FIELD_TYPE } from "../../constants/core-enums";
export async function requestGemAnswers(rules, requestAnswers) {
  const locationRules = rules.filter(rule => rule.type === FIELD_TYPE.TEXT && /^location$/i.test(rule.label));
  if (locationRules.length !== 1 || rules.some(rule => rule.label.trim().toLowerCase() === "address")) return requestAnswers(rules);
  const answers = await requestAnswers(rules.map(rule => locationRules.includes(rule) ? {
    ...rule,
    label: "Address"
  } : rule));
  if (!answers || typeof answers === "string") return answers;
  if (Object.hasOwn(answers.regular ?? {}, "Address")) {
    const regularAnswers = {
      ...answers.regular
    };
    for (const locationRule of locationRules) regularAnswers[locationRule.label] = regularAnswers.Address;
    if (!rules.some(rule => rule.label === "Address")) delete regularAnswers.Address;
    answers.regular = regularAnswers;
  }
  if (answers.fillDataList) answers.fillDataList = answers.fillDataList.flatMap(fillData => fillData.name === "Address" ? [...(rules.some(rule => rule.label === "Address") ? [fillData] : []), ...locationRules.map(locationRule => ({
    ...fillData,
    name: locationRule.label
  }))] : [fillData]);
  return answers;
}
