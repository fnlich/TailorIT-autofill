import { inheritFalconResponseAnswerMarker, isCurrentFalconResponseAnswer } from "./falcon-answer-tracking";
import { normalizeFieldLabel } from "../utils/field-label";
function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function getProfileData(answer) {
  return {
    ...(isPlainObject(answer?.profile_data) ? answer.profile_data : {}),
    ...(isPlainObject(answer?.profileData) ? answer.profileData : {})
  };
}
function mergeFillDataLists(previousAnswer, nextAnswer) {
  const fillDataItems = [...(Array.isArray(previousAnswer?.fillDataList) ? previousAnswer.fillDataList : []), ...(Array.isArray(nextAnswer.fillDataList) ? nextAnswer.fillDataList : [])];
  const indexByLabel = new Map();
  const mergedFillData = [];
  for (const fillData of fillDataItems) {
    const normalizedLabel = normalizeFieldLabel(fillData?.name);
    if (!normalizedLabel) continue;
    const existingIndex = indexByLabel.get(normalizedLabel);
    if (existingIndex === undefined) {
      indexByLabel.set(normalizedLabel, mergedFillData.length);
      mergedFillData.push(fillData);
    } else mergedFillData[existingIndex] = fillData;
  }
  return mergedFillData.length ? mergedFillData : undefined;
}
function preferNonEmptyList(previousList, nextList) {
  return Array.isArray(nextList) && nextList.length > 0 ? [...nextList] : Array.isArray(previousList) && previousList.length > 0 ? [...previousList] : [];
}
export function mergeFalconResponseAnswers(previousAnswer, nextAnswer) {
  const profileData = {
    ...getProfileData(previousAnswer),
    ...getProfileData(nextAnswer)
  };
  const mergedAnswer = {
    ...previousAnswer,
    ...nextAnswer,
    profileData,
    profile_data: profileData,
    education: preferNonEmptyList(previousAnswer?.education, nextAnswer.education),
    workExperience: preferNonEmptyList(previousAnswer?.workExperience, nextAnswer.workExperience),
    skills: preferNonEmptyList(previousAnswer?.skills, nextAnswer.skills),
    regular: {
      ...(isPlainObject(previousAnswer?.regular) ? previousAnswer.regular : {}),
      ...(isPlainObject(nextAnswer.regular) ? nextAnswer.regular : {})
    },
    fillDataList: mergeFillDataLists(previousAnswer, nextAnswer)
  };
  if (nextAnswer.state === undefined && previousAnswer?.state !== undefined) mergedAnswer.state = previousAnswer.state;
  if (nextAnswer.country === undefined && previousAnswer?.country !== undefined) mergedAnswer.country = previousAnswer.country;
  return inheritFalconResponseAnswerMarker(mergedAnswer, nextAnswer, previousAnswer);
}
export class FalconResponseAccumulator {
  declare answer: any;
  declare epoch: any;
  reset() {
    this.epoch += 1;
    this.answer = undefined;
  }
  captureEpoch() {
    return this.epoch;
  }
  record(answer, epoch) {
    if (epoch === this.epoch && isCurrentFalconResponseAnswer(answer)) this.answer = mergeFalconResponseAnswers(this.answer, answer);
  }
  current() {
    return isCurrentFalconResponseAnswer(this.answer) ? this.answer : undefined;
  }
  constructor() {
    this.epoch = 0;
  }
}
