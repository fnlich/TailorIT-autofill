import { SECTION_PROFILE_KEYS } from "../../constants/fill/methods";
function deepClone(value) {
  return Array.isArray(value) ? value.map(deepClone) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, entryValue]) => [key, deepClone(entryValue)])) : value;
}
function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function setClonedProperty(target, key, value) {
  Object.defineProperty(target, key, {
    value: deepClone(value),
    enumerable: true,
    configurable: true,
    writable: true
  });
}
function buildSectionKey(group, index, question) {
  return JSON.stringify([group, index, question]);
}
export class AutofillStreamAnswerAccumulator {
  declare doneEvent: any;
  declare elements: any;
  declare moreInfo: any;
  declare normAnswers: any;
  declare normIndexes: any;
  declare profileData: any;
  declare protectedProfileFields: any;
  declare receivedAnswers: any;
  declare sectionKeys: any;
  declare streamErrors: any;
  constructor(elements) {
    this.normAnswers = new Map();
    this.normIndexes = new Set();
    this.sectionKeys = new Set();
    this.protectedProfileFields = new Set();
    this.profileData = {};
    this.moreInfo = {};
    this.streamErrors = [];
    this.receivedAnswers = 0;
    this.elements = deepClone([...elements]);
  }
  get completedNormIndexes() {
    return new Set(this.normIndexes);
  }
  get completedSectionKeys() {
    return new Set(this.sectionKeys);
  }
  get complete() {
    return !!this.doneEvent;
  }
  get done() {
    return deepClone(this.doneEvent);
  }
  get errors() {
    return deepClone(this.streamErrors);
  }
  apply(event) {
    if (this.doneEvent) return false;
    if (event.type === "answer") {
      if (event.group === "norm") {
        const element = this.elements[event.elementIndex];
        if (!Number.isInteger(event.elementIndex) || event.elementIndex < 0 || !element || element.type === "employment" || element.type === "education" || this.normIndexes.has(event.elementIndex)) return false;
        this.normIndexes.add(event.elementIndex);
        this.normAnswers.set(event.elementIndex, {
          name: event.question,
          value: deepClone(event.answer),
          elementIndex: event.elementIndex
        });
        if (event.question !== "Employment" && event.question !== "Education") {
          this.protectedProfileFields.add(event.question);
          setClonedProperty(this.profileData, event.question, event.answer);
        }
      } else {
        if (!Number.isInteger(event.index) || event.index < 0) return false;
        const sectionKey = buildSectionKey(event.group, event.index, event.question);
        if (this.sectionKeys.has(sectionKey)) return false;
        this.sectionKeys.add(sectionKey);
        const section = this.getSection(event.group);
        const row = this.getRow(section, event.index);
        setClonedProperty(row, event.question, event.answer);
        section[event.index] = row;
      }
      Object.assign(this.moreInfo, deepClone(event.more_info ?? {}));
      this.receivedAnswers++;
      return true;
    }
    if (event.type === "profile") {
      for (const [profileKey, profileValue] of Object.entries(event.profileData)) {
        const group = profileKey === "Employment" ? "employment" : profileKey === "Education" ? "education" : undefined;
        if (group) {
          if (!Array.isArray(profileValue)) continue;
          const profileSection = this.getSection(group);
          for (const rowData of profileValue) {
            if (!isPlainObject(rowData) || !Number.isInteger(rowData.index) || rowData.index < 0) continue;
            const rowIndex = rowData.index;
            const profileRow = this.getRow(profileSection, rowIndex);
            for (const [fieldName, fieldValue] of Object.entries(rowData)) if (!this.sectionKeys.has(buildSectionKey(group, rowIndex, fieldName))) setClonedProperty(profileRow, fieldName, fieldValue);
            profileSection[rowIndex] = profileRow;
          }
        } else if (!this.protectedProfileFields.has(profileKey)) setClonedProperty(this.profileData, profileKey, profileValue);
      }
      return true;
    }
    if (event.type === "error") this.streamErrors.push(deepClone(event));else {
      this.doneEvent = deepClone(event);
      Object.assign(this.moreInfo, deepClone(event.more_info ?? {}));
    }
    return true;
  }
  snapshot() {
    return {
      profile_data: deepClone(this.profileData),
      fill_data_list: [...this.normAnswers.entries()].sort(([indexA], [indexB]) => indexA - indexB).map(([, answer]) => deepClone(answer)),
      more_info: deepClone(this.moreInfo),
      ...(this.doneEvent?.resume_name !== undefined ? {
        resume_name: this.doneEvent.resume_name
      } : {})
    };
  }
  finish() {
    const isSuccess = this.doneEvent?.success === true;
    return {
      complete: this.complete,
      success: isSuccess,
      partial: !isSuccess && this.receivedAnswers > 0,
      incomplete: !this.complete,
      pendingNormIndexes: this.elements.flatMap((element, index) => element.type === "employment" || element.type === "education" || this.normIndexes.has(index) ? [] : [index]),
      errors: this.errors
    };
  }
  getSection(group) {
    const profileKey = SECTION_PROFILE_KEYS[group];
    if (!Array.isArray(this.profileData[profileKey])) this.profileData[profileKey] = [];
    return this.profileData[profileKey];
  }
  getRow(section, index) {
    while (section.length <= index) section.push({});
    if (!Object.hasOwn(section[index], "index")) section[index].index = index;
    return section[index];
  }
}
