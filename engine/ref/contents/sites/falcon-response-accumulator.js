var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "mergeFalconResponseAnswers", () => mergeFalconResponseAnswers),
  parcelHelpers.export(exports, "FalconResponseAccumulator", () => FalconResponseAccumulator);
var _falconAnswerTracking = require("~contents/sites/falcon-answer-tracking"),
  _fieldLabel = require("~utils/fieldLabel");
function isPlainObject(value) {
  return !!value && "object" == typeof value && !Array.isArray(value)
}
function getProfileData(answer) {
  return {
    ...isPlainObject(answer?.profile_data) ? answer.profile_data : {},
    ...isPlainObject(answer?.profileData) ? answer.profileData : {}
  }
}
function mergeFillDataLists(previousAnswer, nextAnswer) {
  let fillDataItems = [
      ...Array.isArray(previousAnswer?.fillDataList) ? previousAnswer.fillDataList : [],
      ...Array.isArray(nextAnswer.fillDataList) ? nextAnswer.fillDataList : []
    ],
    indexByLabel = new Map,
    mergedFillData = [];
  for (let fillData of fillDataItems) {
    let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(fillData?.name);
    if (!normalizedLabel) continue;
    let existingIndex = indexByLabel.get(normalizedLabel);
    undefined === existingIndex
      ? (indexByLabel.set(normalizedLabel, mergedFillData.length),
        mergedFillData.push(fillData))
      : mergedFillData[existingIndex] = fillData
  }
  return mergedFillData.length ? mergedFillData : undefined
}
function preferNonEmptyList(previousList, nextList) {
  return Array.isArray(nextList) && nextList.length > 0
    ? [...nextList]
    : Array.isArray(previousList) && previousList.length > 0 ? [...previousList] : []
}
function mergeFalconResponseAnswers(previousAnswer, nextAnswer) {
  let profileData = { ...getProfileData(previousAnswer), ...getProfileData(nextAnswer) },
    mergedAnswer = {
      ...previousAnswer,
      ...nextAnswer,
      profileData: profileData,
      profile_data: profileData,
      education: preferNonEmptyList(previousAnswer?.education, nextAnswer.education),
      workExperience: preferNonEmptyList(previousAnswer?.workExperience, nextAnswer.workExperience),
      skills: preferNonEmptyList(previousAnswer?.skills, nextAnswer.skills),
      regular: {
        ...isPlainObject(previousAnswer?.regular) ? previousAnswer.regular : {},
        ...isPlainObject(nextAnswer.regular) ? nextAnswer.regular : {}
      },
      fillDataList: mergeFillDataLists(previousAnswer, nextAnswer)
    };
  return undefined === nextAnswer.state && previousAnswer?.state !== undefined && (mergedAnswer.state = previousAnswer.state),
    undefined === nextAnswer.country
      && previousAnswer?.country !== undefined
      && (mergedAnswer.country = previousAnswer.country),
    (0, _falconAnswerTracking.inheritFalconResponseAnswerMarker)(
      mergedAnswer,
      nextAnswer,
      previousAnswer
    )
}
class FalconResponseAccumulator {
  reset() {
    this.epoch += 1, this.answer = undefined
  }
  captureEpoch() {
    return this.epoch
  }
  record(answer, epoch) {
    epoch === this.epoch
      && (0, _falconAnswerTracking.isCurrentFalconResponseAnswer)(answer)
      && (this.answer = mergeFalconResponseAnswers(this.answer, answer))
  }
  current() {
    return (0, _falconAnswerTracking.isCurrentFalconResponseAnswer)(this.answer) ? this.answer : undefined
  }
  constructor() {
    this.epoch = 0
  }
}
