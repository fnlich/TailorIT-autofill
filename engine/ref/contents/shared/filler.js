var QueueStatus,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "FillError", () => FillError),
  parcelHelpers.export(exports, "ValueError", () => ValueError),
  parcelHelpers.export(exports, "TaskQueue", () => TaskQueue),
  parcelHelpers.export(exports, "ProgressTracker", () => ProgressTracker);
var _lodashEs = require("lodash-es"),
  _cancellation = require("~contents/methods/cancellation"),
  _track = require("~contents/methods/track"),
  _autofillProgressProtocol = require("~core/autofill-progress-protocol"),
  _dom = require("~core/dom"),
  _answer = require("~core/phone-country-code/answer"),
  _fieldLabel = require("~utils/fieldLabel");
let HIDDEN_PROGRESS_FIELD_KEYS = new Set((0, _answer.PHONE_COUNTRY_CODE_ANSWER_LABELS).map(answerLabel => (0, _fieldLabel.normalizeFieldLabel)(answerLabel)));
function getSectionLabel(sectionType) {
  return "education" === sectionType ? "Education" : "employment" === sectionType ? "Employment" : undefined
}
function formatProgressFieldLabel(label, fieldType) {
  let sectionLabel = getSectionLabel(fieldType);
  if (sectionLabel) return sectionLabel;
  let displayLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(label),
    normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(displayLabel);
  return /^(education|education history|education experience|educational details)( \d+)?$/.test(normalizedLabel)
    ? "Education"
    : /^(employment|experience|work experience|workexperience|employment history|experience details)( \d+)?$/.test(normalizedLabel)
      ? "Employment"
      : displayLabel
}
!function (QueueStatus) {
  QueueStatus[QueueStatus.isIdle = 0] = "isIdle",
    QueueStatus[QueueStatus.isRunning = 1] = "isRunning",
    QueueStatus[QueueStatus.isPaused = 2] = "isPaused"
}(QueueStatus || (QueueStatus = {}));
class FillError extends Error {
  constructor(message = "Fill failed") {
    super(message), this.name = "FillError"
  }
}
class ValueError extends Error {
  constructor(message = "Value error") {
    super(message), this.name = "ValueError"
  }
}
class TaskQueue {
  constructor() {
    this.queue = [], this.status = QueueStatus.isIdle
  }
  add(task) {
    this.queue.push(task)
  }
  async run() {
    if (this.status !== QueueStatus.isIdle)
      throw Error(`Queue is already started. Current status: ${this.status}`);
    await this.drain()
  }
  pause() {
    this.status = QueueStatus.isPaused
  }
  async resume() {
    if (this.status !== QueueStatus.isPaused) throw Error("Can't resume the queue not paused.");
    await this.drain()
  }
  async drain() {
    this.status = QueueStatus.isRunning;
    try {
      await this.executeNextTask()
    } finally {
      this.status === QueueStatus.isRunning && (this.status = QueueStatus.isIdle)
    }
  }
  clear() {
    this.queue = [], this.status = QueueStatus.isIdle
  }
  async executeNextTask() {
    if (0 === this.queue.length) {
      this.status = QueueStatus.isIdle;
      return
    }
    if (this.status === QueueStatus.isPaused) throw Error("Queue is paused, can't execute next task. ");
    (0, _cancellation.checkpoint)();
    let task = this.queue.shift(), cancelledError = null;
    try {
      let result = task();
      result && "function" == typeof result.then && await result
    } catch (error) {
      error instanceof _cancellation.CancelledError
        ? cancelledError = error
        : console.error("Task execution failed:", error)
    }
    if (cancelledError) throw cancelledError;
    await this.executeNextTask()
  }
}
class ProgressTracker {
  constructor() {
    this.progressSessionId = (0, _autofillProgressProtocol.createAutofillProgressSessionId)(),
      this.hasSentProgressSnapshot = false,
      this.setHiddenProgressFieldsVisibleWhen = predicate => {
        this.hiddenProgressFieldsVisibleWhen = predicate
      },
      this.syncProgress = () => {
        (0, _track.sendProgressMessage)(this.fieldStatus, this.progressSessionId),
          this.hasSentProgressSnapshot = true
      },
      this.sendProgressPatch = patch => {
        if (!this.hasSentProgressSnapshot) {
          this.syncProgress();
          return
        }
        if ("function" == typeof _track.sendProgressPatchMessage) {
          (0, _track.sendProgressPatchMessage)({ sessionId: this.progressSessionId, ...patch });
          return
        }
        (0, _track.sendProgressMessage)(this.fieldStatus, this.progressSessionId)
      },
      this.setCurrentField = fieldLabel => {
        this.fieldStatus.currentField = null == fieldLabel ? fieldLabel : formatProgressFieldLabel(fieldLabel),
          this.sendProgressPatch({ currentField: this.fieldStatus.currentField })
      },
      this.setFieldsRequiredStatus = requiredStatuses => {
        let dedupedStatuses = this.dedupeRequiredStatus(requiredStatuses),
          incomingKeys = new Set(dedupedStatuses.map(status => this.getFieldStatusKey(status))),
          filledKeys = new Set(this.fieldStatus.filledFields.map(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel))),
          retainedStatuses = this.fieldStatus.fieldRequiredStatus.filter(existingStatus => {
            let statusKey = this.getFieldStatusKey(existingStatus);
            return !incomingKeys.has(statusKey) && !HIDDEN_PROGRESS_FIELD_KEYS.has(statusKey) && filledKeys.has(statusKey)
          });
        this.fieldStatus.fieldRequiredStatus = [...dedupedStatuses, ...retainedStatuses],
          (0, _dom.setFieldFocusRules)(this.fieldStatus.fieldRequiredStatus),
          this.syncProgress()
      },
      this.replaceFieldProgress = (previousLabel, requiredStatus) => {
        let previousKey = (0, _fieldLabel.normalizeFieldLabel)(formatProgressFieldLabel(previousLabel)),
          formattedStatus = this.formatRequiredStatusLabel(requiredStatus);
        return !(!previousKey
            || previousKey === this.getFieldStatusKey(formattedStatus)
            || this.isHiddenProgressField(formattedStatus.label))
          && !!this.fieldStatus.fieldRequiredStatus.some(status => this.getFieldStatusKey(status) === previousKey)
          && (this.fieldStatus.fieldRequiredStatus = this.dedupeRequiredStatus([
            ...this.fieldStatus.fieldRequiredStatus.filter(status => this.getFieldStatusKey(status) !== previousKey),
            formattedStatus
          ]),
            this.fieldStatus.filledFields = this.fieldStatus.filledFields.filter(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) !== previousKey),
            this.fieldStatus.missingFields = this.fieldStatus.missingFields.filter(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) !== previousKey),
            this.fieldStatus.fieldItemResults && delete this.fieldStatus.fieldItemResults[previousKey],
            (0, _fieldLabel.normalizeFieldLabel)(this.fieldStatus.currentField ?? "") === previousKey
              && (this.fieldStatus.currentField = null),
            (0, _dom.setFieldFocusRules)(this.fieldStatus.fieldRequiredStatus),
            this.syncProgress(),
            true)
      },
      this.removeFieldStatus = label => {
        let targetKey = (0, _fieldLabel.normalizeFieldLabel)(label);
        if (!targetKey) return;
        let fieldStatus = this.fieldStatus,
          matchesTarget = candidateLabel => (0, _fieldLabel.normalizeFieldLabel)(candidateLabel) === targetKey;
        (fieldStatus.fieldRequiredStatus.some(status => matchesTarget(status.label))
            || fieldStatus.filledFields.some(matchesTarget)
            || fieldStatus.missingFields.some(matchesTarget)
            || Object.keys(fieldStatus.fieldItemResults || {}).some(matchesTarget))
          && (fieldStatus.fieldRequiredStatus = fieldStatus.fieldRequiredStatus.filter(status => !matchesTarget(status.label)),
            fieldStatus.filledFields = fieldStatus.filledFields.filter(filledLabel => !matchesTarget(filledLabel)),
            fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => !matchesTarget(missingLabel)),
            fieldStatus.fieldItemResults = Object.fromEntries(Object.entries(fieldStatus.fieldItemResults || {}).filter(([itemKey]) => !matchesTarget(itemKey))),
            fieldStatus.currentField && matchesTarget(fieldStatus.currentField) && (fieldStatus.currentField = null),
            (0, _dom.setFieldFocusRules)(fieldStatus.fieldRequiredStatus),
            this.syncProgress())
      },
      this.updateFieldRequiredStatus = requiredStatus => {
        if (this.isHiddenProgressField(requiredStatus)) return;
        let formattedStatus = this.formatRequiredStatusLabel(requiredStatus),
          statusKey = this.getFieldStatusKey(formattedStatus),
          existingIndex = this.fieldStatus.fieldRequiredStatus.findIndex(status => status.label === formattedStatus.label || !!statusKey && this.getFieldStatusKey(status) === statusKey);
        this.fieldStatus.fieldRequiredStatus = -1 !== existingIndex
          ? this.fieldStatus.fieldRequiredStatus.map((status, index) => index === existingIndex ? this.mergeRequiredStatus(status, formattedStatus) : status)
          : [...this.fieldStatus.fieldRequiredStatus, formattedStatus],
          (0, _dom.updateFieldFocusRule)(this.fieldStatus.fieldRequiredStatus[-1 !== existingIndex ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1]);
        let updatedStatus = this.fieldStatus.fieldRequiredStatus[-1 !== existingIndex ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1];
        this.sendProgressPatch({
          requiredField: {
            label: updatedStatus.label,
            required: updatedStatus.required,
            ...updatedStatus.metadata ? { metadata: updatedStatus.metadata } : {}
          }
        })
      },
      this.replaceFieldRequiredStatus = requiredStatus => {
        if (this.isHiddenProgressField(requiredStatus)) {
          let hiddenKey = this.getFieldStatusKey(requiredStatus);
          this.fieldStatus.fieldRequiredStatus.some(status => this.getFieldStatusKey(status) === hiddenKey)
            && (this.fieldStatus.fieldRequiredStatus = this.fieldStatus.fieldRequiredStatus.filter(status => this.getFieldStatusKey(status) !== hiddenKey),
              (0, _dom.setFieldFocusRules)(this.fieldStatus.fieldRequiredStatus),
              this.syncProgress());
          return
        }
        let formattedStatus = this.formatRequiredStatusLabel(requiredStatus),
          statusKey = this.getFieldStatusKey(formattedStatus),
          existingIndex = this.fieldStatus.fieldRequiredStatus.findIndex(status => status.label === formattedStatus.label || !!statusKey && this.getFieldStatusKey(status) === statusKey);
        this.fieldStatus.fieldRequiredStatus = -1 !== existingIndex
          ? this.fieldStatus.fieldRequiredStatus.map((status, index) => index === existingIndex
            ? {
              ...status,
              ...formattedStatus,
              label: status.label || formattedStatus.label,
              required: formattedStatus.required
            }
            : status)
          : [...this.fieldStatus.fieldRequiredStatus, formattedStatus],
          (0, _dom.updateFieldFocusRule)(this.fieldStatus.fieldRequiredStatus[-1 !== existingIndex ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1]);
        let updatedStatus = this.fieldStatus.fieldRequiredStatus[-1 !== existingIndex ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1];
        this.sendProgressPatch({
          requiredField: {
            label: updatedStatus.label,
            required: updatedStatus.required,
            ...updatedStatus.metadata ? { metadata: updatedStatus.metadata } : {}
          }
        })
      },
      this.updateFilledProgress = label => {
        let displayLabel = formatProgressFieldLabel(label);
        this.fieldStatus.missingFields = this.fieldStatus.missingFields.filter(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) !== (0, _fieldLabel.normalizeFieldLabel)(displayLabel)),
          this.fieldStatus.filledFields = [
            ...this.fieldStatus.filledFields.filter(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) !== (0, _fieldLabel.normalizeFieldLabel)(displayLabel)),
            displayLabel
          ],
          this.sendProgressPatch({
            ...this.completeCurrentField(displayLabel),
            fieldResult: { label: displayLabel, status: "filled" }
          })
      },
      this.updateMissedProgress = label => {
        let displayLabel = formatProgressFieldLabel(label);
        this.fieldStatus.filledFields = this.fieldStatus.filledFields.filter(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) !== (0, _fieldLabel.normalizeFieldLabel)(displayLabel)),
          this.fieldStatus.missingFields = [
            ...this.fieldStatus.missingFields.filter(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) !== (0, _fieldLabel.normalizeFieldLabel)(displayLabel)),
            displayLabel
          ],
          this.sendProgressPatch({
            ...this.completeCurrentField(displayLabel),
            fieldResult: { label: displayLabel, status: "missing" }
          })
      },
      this.updateFieldItemProgress = (label, itemResult) => {
        let displayLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(label),
          fieldKey = (0, _fieldLabel.normalizeFieldLabel)(displayLabel),
          itemResultSnapshot = {
            status: itemResult.status,
            requestedItems: [...itemResult.requestedItems],
            succeededItems: [...itemResult.succeededItems],
            failedItems: [...itemResult.failedItems]
          };
        this.fieldStatus.filledFields = this.fieldStatus.filledFields.filter(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) !== fieldKey),
          this.fieldStatus.missingFields = this.fieldStatus.missingFields.filter(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) !== fieldKey),
          this.fieldStatus.fieldItemResults = { ...this.fieldStatus.fieldItemResults, [fieldKey]: itemResultSnapshot },
          "filled" === itemResult.status
            ? this.fieldStatus.filledFields = [...this.fieldStatus.filledFields, displayLabel]
            : this.fieldStatus.missingFields = [...this.fieldStatus.missingFields, displayLabel],
          this.sendProgressPatch({
            ...this.completeCurrentField(displayLabel),
            fieldResult: {
              label: displayLabel,
              status: "filled" === itemResult.status ? "filled" : "missing",
              itemResult: itemResultSnapshot
            }
          })
      },
      this.replaceSectionResult = sectionResult => {
        this.writeSectionResult(sectionResult, true)
      },
      this.updateSectionResult = sectionResult => {
        this.writeSectionResult(sectionResult, false)
      },
      this.fieldStatus = {
        fieldRequiredStatus: [],
        missingFields: [],
        filledFields: [],
        fieldItemResults: {},
        currentField: null
      }
  }
  getFieldStatusKey(status) {
    return (0, _fieldLabel.normalizeFieldLabel)(status.label)
  }
  formatRequiredStatusLabel(status) {
    return { ...status, label: formatProgressFieldLabel(status.label, status.type) }
  }
  mergeRequiredStatus(existingStatus, incomingStatus) {
    let required = true === existingStatus.required
      || true === incomingStatus.required
      || false !== existingStatus.required && false !== incomingStatus.required && null;
    return {
      ...existingStatus,
      ...incomingStatus,
      label: existingStatus.label || incomingStatus.label,
      required: required
    }
  }
  isHiddenProgressField(field) {
    return HIDDEN_PROGRESS_FIELD_KEYS.has((0, _fieldLabel.normalizeFieldLabel)(String(field?.label ?? "")))
      && this.hiddenProgressFieldsVisibleWhen?.(field) !== true
  }
  dedupeRequiredStatus(statuses) {
    let statusByKey = new Map, dedupedStatuses = [];
    for (let status of statuses) {
      if (this.isHiddenProgressField(status)) continue;
      let formattedStatus = this.formatRequiredStatusLabel(status),
        statusKey = this.getFieldStatusKey(formattedStatus);
      if (!statusKey) {
        dedupedStatuses.push(formattedStatus);
        continue
      }
      let existingStatus = statusByKey.get(statusKey);
      if (!existingStatus) {
        statusByKey.set(statusKey, formattedStatus),
          dedupedStatuses.push(formattedStatus);
        continue
      }
      let mergedStatus = this.mergeRequiredStatus(existingStatus, formattedStatus);
      statusByKey.set(statusKey, mergedStatus);
      let existingIndex = dedupedStatuses.indexOf(existingStatus);
      -1 !== existingIndex && (dedupedStatuses[existingIndex] = mergedStatus)
    }
    return dedupedStatuses
  }
  completeCurrentField(label) {
    let currentField = this.fieldStatus.currentField;
    return null == currentField
      || (0, _fieldLabel.normalizeFieldLabel)(currentField) !== (0, _fieldLabel.normalizeFieldLabel)(label)
      ? {}
      : (this.fieldStatus.currentField = null, { currentField: null })
  }
  writeSectionResult(sectionResult, shouldReplace) {
    let formattedSection = {
        type: sectionResult.type,
        label: getSectionLabel(sectionResult.type),
        rows: sectionResult.rows.map(row => ({
          index: row.index,
          ...row.title ? { title: row.title } : {},
          ...row.subtitle ? { subtitle: row.subtitle } : {},
          status: row.status,
          fields: row.fields.map(field => ({
            label: (0, _fieldLabel.formatFieldLabelForDisplay)(field.label),
            ...field.value ? { value: field.value } : {},
            status: field.status,
            ..."boolean" == typeof field.required ? { required: field.required } : {}
          }))
        }))
      },
      sectionResults = this.fieldStatus.sectionResults ?? [],
      existingIndex = sectionResults.findIndex(section => section.type === formattedSection.type),
      nextSection = -1 === existingIndex || shouldReplace
        ? formattedSection
        : {
          ...formattedSection,
          rows: [
            ...new Map([...sectionResults[existingIndex].rows, ...formattedSection.rows].map(row => [row.index, row]))
              .values()
          ].sort((rowA, rowB) => rowA.index - rowB.index)
        };
    this.fieldStatus.sectionResults = -1 === existingIndex
      ? [...sectionResults, nextSection]
      : sectionResults.map((section, index) => index === existingIndex ? nextSection : section),
      this.sendProgressPatch({ sectionResults: this.fieldStatus.sectionResults })
  }
  clear() {
    this.fieldStatus = {
      fieldRequiredStatus: [],
      missingFields: [],
      filledFields: [],
      fieldItemResults: {},
      currentField: null
    },
      this.progressSessionId = (0, _autofillProgressProtocol.createAutofillProgressSessionId)(),
      this.hasSentProgressSnapshot = false,
      (0, _dom.clearFieldFocusRules)()
  }
  generateFinalProgress() {
    return {
      fieldRequiredStatus: this.fieldStatus.fieldRequiredStatus.map(status => (0, _lodashEs.pick)(status, ["label", "required", "metadata"])),
      filledFields: this.fieldStatus.filledFields,
      missingFields: this.fieldStatus.missingFields,
      fieldItemResults: Object.fromEntries(Object.entries(this.fieldStatus.fieldItemResults ?? {})
        .map(([fieldKey, itemResult]) => [
          fieldKey,
          {
            status: itemResult.status,
            requestedItems: [...itemResult.requestedItems],
            succeededItems: [...itemResult.succeededItems],
            failedItems: [...itemResult.failedItems]
          }
        ])),
      ...this.fieldStatus.sectionResults
        ? {
          sectionResults: this.fieldStatus.sectionResults.map(section => ({
            type: section.type,
            label: section.label,
            rows: section.rows.map(row => ({
              index: row.index,
              ...row.title ? { title: row.title } : {},
              ...row.subtitle ? { subtitle: row.subtitle } : {},
              status: row.status,
              fields: row.fields.map(field => ({
                label: field.label,
                ...field.value ? { value: field.value } : {},
                status: field.status,
                ..."boolean" == typeof field.required ? { required: field.required } : {}
              }))
            }))
          }))
        }
        : {}
    }
  }
}
