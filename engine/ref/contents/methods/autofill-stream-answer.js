var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "AutofillStreamAnswerAccumulator",
    () => AutofillStreamAnswerAccumulator
  );
let SECTION_PROFILE_KEYS = { employment: "Employment", education: "Education" };
function deepClone(value) {
  return Array.isArray(value)
    ? value.map(deepClone)
    : value && "object" == typeof value
      ? Object.fromEntries(Object.entries(value).map(([key, entryValue]) => [key, deepClone(entryValue)]))
      : value
}
function isPlainObject(value) {
  return !!value && "object" == typeof value && !Array.isArray(value)
}
function setClonedProperty(target, key, value) {
  Object.defineProperty(
    target,
    key,
    { value: deepClone(value), enumerable: true, configurable: true, writable: true }
  )
}
function buildSectionKey(group, index, question) {
  return JSON.stringify([group, index, question])
}
class AutofillStreamAnswerAccumulator {
  constructor(elements) {
    this.normAnswers = new Map,
      this.normIndexes = new Set,
      this.sectionKeys = new Set,
      this.protectedProfileFields = new Set,
      this.profileData = {},
      this.moreInfo = {},
      this.streamErrors = [],
      this.receivedAnswers = 0,
      this.elements = deepClone([...elements])
  }
  get completedNormIndexes() {
    return new Set(this.normIndexes)
  }
  get completedSectionKeys() {
    return new Set(this.sectionKeys)
  }
  get complete() {
    return !!this.doneEvent
  }
  get done() {
    return deepClone(this.doneEvent)
  }
  get errors() {
    return deepClone(this.streamErrors)
  }
  apply(event) {
    if (this.doneEvent) return false;
    if ("answer" === event.type) {
      if ("norm" === event.group) {
        let element = this.elements[event.elementIndex];
        if (!Number.isInteger(event.elementIndex)
          || event.elementIndex < 0
          || !element
          || "employment" === element.type
          || "education" === element.type
          || this.normIndexes.has(event.elementIndex))
          return false;
        this.normIndexes.add(event.elementIndex),
          this.normAnswers.set(event.elementIndex, {
            name: event.question,
            value: deepClone(event.answer),
            elementIndex: event.elementIndex
          }),
          "Employment" !== event.question
            && "Education" !== event.question
            && (this.protectedProfileFields.add(event.question),
              setClonedProperty(this.profileData, event.question, event.answer))
      } else {
        if (!Number.isInteger(event.index) || event.index < 0) return false;
        let sectionKey = buildSectionKey(event.group, event.index, event.question);
        if (this.sectionKeys.has(sectionKey)) return false;
        this.sectionKeys.add(sectionKey);
        let section = this.getSection(event.group),
          row = this.getRow(section, event.index);
        setClonedProperty(row, event.question, event.answer),
          section[event.index] = row
      }
      return Object.assign(this.moreInfo, deepClone(event.more_info ?? {})),
        this.receivedAnswers++,
        true
    }
    if ("profile" === event.type) {
      for (let[profileKey, profileValue]of Object.entries(event.profileData)) {
        let group = "Employment" === profileKey ? "employment" : "Education" === profileKey ? "education" : undefined;
        if (group) {
          if (!Array.isArray(profileValue)) continue;
          let profileSection = this.getSection(group);
          for (let rowData of profileValue) {
            if (!isPlainObject(rowData) || !Number.isInteger(rowData.index) || rowData.index < 0) continue;
            let rowIndex = rowData.index,
              profileRow = this.getRow(profileSection, rowIndex);
            for (let[fieldName, fieldValue]of Object.entries(rowData))
              this.sectionKeys.has(buildSectionKey(group, rowIndex, fieldName))
                || setClonedProperty(profileRow, fieldName, fieldValue);
            profileSection[rowIndex] = profileRow
          }
        } else
          this.protectedProfileFields.has(profileKey) || setClonedProperty(this.profileData, profileKey, profileValue)
      }
      return true
    }
    return "error" === event.type
      ? this.streamErrors.push(deepClone(event))
      : (this.doneEvent = deepClone(event),
        Object.assign(this.moreInfo, deepClone(event.more_info ?? {}))),
      true
  }
  snapshot() {
    return {
      profile_data: deepClone(this.profileData),
      fill_data_list: [...this.normAnswers.entries()].sort(([indexA], [indexB]) => indexA - indexB)
        .map(([, answer]) => deepClone(answer)),
      more_info: deepClone(this.moreInfo),
      ...this.doneEvent?.resume_name !== undefined ? { resume_name: this.doneEvent.resume_name } : {}
    }
  }
  finish() {
    let isSuccess = this.doneEvent?.success === true;
    return {
      complete: this.complete,
      success: isSuccess,
      partial: !isSuccess && this.receivedAnswers > 0,
      incomplete: !this.complete,
      pendingNormIndexes: this.elements.flatMap((element, index) => "employment" === element.type || "education" === element.type || this.normIndexes.has(index) ? [] : [index]),
      errors: this.errors
    }
  }
  getSection(group) {
    let profileKey = SECTION_PROFILE_KEYS[group];
    return Array.isArray(this.profileData[profileKey]) || (this.profileData[profileKey] = []),
      this.profileData[profileKey]
  }
  getRow(section, index) {
    for (; section.length <= index;) section.push({});
    return Object.hasOwn(section[index], "index") || (section[index].index = index),
      section[index]
  }
}
