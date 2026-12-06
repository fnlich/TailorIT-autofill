var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "requestGemAnswers", () => requestGemAnswers);
var _enums = require("~core/enums");
async function requestGemAnswers(rules, requestAnswers) {
  let locationRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.TEXT && /^location$/i.test(rule.label));
  if (1 !== locationRules.length || rules.some(rule => "address" === rule.label.trim().toLowerCase())) return requestAnswers(rules);
  let answers = await requestAnswers(rules.map(rule => locationRules.includes(rule) ? { ...rule, label: "Address" } : rule));
  if (!answers || "string" == typeof answers) return answers;
  if (Object.hasOwn(answers.regular ?? {}, "Address")) {
    let regularAnswers = { ...answers.regular };
    for (let locationRule of locationRules)
      regularAnswers[locationRule.label] = regularAnswers.Address;
    rules.some(rule => "Address" === rule.label) || delete regularAnswers.Address,
      answers.regular = regularAnswers
  }
  return answers.fillDataList
    && (answers.fillDataList = answers.fillDataList.flatMap(fillData => "Address" === fillData.name
      ? [
        ...rules.some(rule => "Address" === rule.label) ? [fillData] : [],
        ...locationRules.map(locationRule => ({ ...fillData, name: locationRule.label }))
      ]
      : [fillData])),
    answers
}
