import { pick } from "lodash-es";
import { checkpoint, CancelledError } from "../methods/cancellation";
import { sendProgressMessage, sendProgressPatchMessage } from "../methods/track";
import { createAutofillProgressSessionId } from "../../core/autofill-progress-protocol";
import { setFieldFocusRules, updateFieldFocusRule, clearFieldFocusRules } from "../../core/dom";
import { PHONE_COUNTRY_CODE_ANSWER_LABELS } from "../../core/phone-country-code/answer";
import { normalizeFieldLabel, formatFieldLabelForDisplay } from "../../utils/field-label";
import { QUEUE_STATUS } from "../../constants/fill/shared";
const HIDDEN_PROGRESS_FIELD_KEYS = new Set(PHONE_COUNTRY_CODE_ANSWER_LABELS.map(answerLabel => normalizeFieldLabel(answerLabel)));
function getSectionLabel(sectionType) {
  return sectionType === "education" ? "Education" : sectionType === "employment" ? "Employment" : undefined;
}
function formatProgressFieldLabel(label, fieldType?) {
  const sectionLabel = getSectionLabel(fieldType);
  if (sectionLabel) return sectionLabel;
  const displayLabel = formatFieldLabelForDisplay(label);
  const normalizedLabel = normalizeFieldLabel(displayLabel);
  return /^(education|education history|education experience|educational details)( \d+)?$/.test(normalizedLabel) ? "Education" : /^(employment|experience|work experience|workexperience|employment history|experience details)( \d+)?$/.test(normalizedLabel) ? "Employment" : displayLabel;
}
export class FillError extends Error {
  constructor(message = "Fill failed") {
    super(message);
    this.name = "FillError";
  }
}
export class ValueError extends Error {
  constructor(message = "Value error") {
    super(message);
    this.name = "ValueError";
  }
}
export class TaskQueue {
  declare queue: any;
  declare status: any;
  constructor() {
    this.queue = [];
    this.status = QUEUE_STATUS.isIdle;
  }
  add(task) {
    this.queue.push(task);
  }
  async run() {
    if (this.status !== QUEUE_STATUS.isIdle) throw Error(`Queue is already started. Current status: ${this.status}`);
    await this.drain();
  }
  pause() {
    this.status = QUEUE_STATUS.isPaused;
  }
  async resume() {
    if (this.status !== QUEUE_STATUS.isPaused) throw Error("Can't resume the queue not paused.");
    await this.drain();
  }
  async drain() {
    this.status = QUEUE_STATUS.isRunning;
    try {
      await this.executeNextTask();
    } finally {
      if (this.status === QUEUE_STATUS.isRunning) this.status = QUEUE_STATUS.isIdle;
    }
  }
  clear() {
    this.queue = [];
    this.status = QUEUE_STATUS.isIdle;
  }
  async executeNextTask() {
    if (this.queue.length === 0) {
      this.status = QUEUE_STATUS.isIdle;
      return;
    }
    if (this.status === QUEUE_STATUS.isPaused) throw Error("Queue is paused, can't execute next task. ");
    checkpoint();
    const task = this.queue.shift();
    let cancelledError = null;
    try {
      const result = task();
      if (result && typeof result.then === "function") await result;
    } catch (error) {
      if (error instanceof CancelledError) cancelledError = error;else console.error("Task execution failed:", error);
    }
    if (cancelledError) throw cancelledError;
    await this.executeNextTask();
  }
}
export class ProgressTracker {
  declare fieldStatus: any;
  declare hasSentProgressSnapshot: any;
  declare hiddenProgressFieldsVisibleWhen: any;
  declare progressSessionId: any;
  declare removeFieldStatus: any;
  declare replaceFieldProgress: any;
  declare replaceFieldRequiredStatus: any;
  declare replaceSectionResult: any;
  declare sendProgressPatch: any;
  declare setCurrentField: any;
  declare setFieldsRequiredStatus: any;
  declare setHiddenProgressFieldsVisibleWhen: any;
  declare syncProgress: any;
  declare updateFieldItemProgress: any;
  declare updateFieldRequiredStatus: any;
  declare updateFilledProgress: any;
  declare updateMissedProgress: any;
  declare updateSectionResult: any;
  constructor() {
    this.progressSessionId = createAutofillProgressSessionId();
    this.hasSentProgressSnapshot = false;
    this.setHiddenProgressFieldsVisibleWhen = predicate => {
      this.hiddenProgressFieldsVisibleWhen = predicate;
    };
    this.syncProgress = () => {
      sendProgressMessage(this.fieldStatus, this.progressSessionId);
      this.hasSentProgressSnapshot = true;
    };
    this.sendProgressPatch = patch => {
      if (!this.hasSentProgressSnapshot) {
        this.syncProgress();
        return;
      }
      if (typeof sendProgressPatchMessage === "function") {
        sendProgressPatchMessage({
          sessionId: this.progressSessionId,
          ...patch
        });
        return;
      }
      sendProgressMessage(this.fieldStatus, this.progressSessionId);
    };
    this.setCurrentField = fieldLabel => {
      this.fieldStatus.currentField = fieldLabel == null ? fieldLabel : formatProgressFieldLabel(fieldLabel);
      this.sendProgressPatch({
        currentField: this.fieldStatus.currentField
      });
    };
    this.setFieldsRequiredStatus = requiredStatuses => {
      const dedupedStatuses = this.dedupeRequiredStatus(requiredStatuses);
      const incomingKeys = new Set(dedupedStatuses.map(status => this.getFieldStatusKey(status)));
      const filledKeys = new Set(this.fieldStatus.filledFields.map(filledLabel => normalizeFieldLabel(filledLabel)));
      const retainedStatuses = this.fieldStatus.fieldRequiredStatus.filter(existingStatus => {
        const statusKey = this.getFieldStatusKey(existingStatus);
        return !incomingKeys.has(statusKey) && !HIDDEN_PROGRESS_FIELD_KEYS.has(statusKey) && filledKeys.has(statusKey);
      });
      this.fieldStatus.fieldRequiredStatus = [...dedupedStatuses, ...retainedStatuses];
      setFieldFocusRules(this.fieldStatus.fieldRequiredStatus);
      this.syncProgress();
    };
    this.replaceFieldProgress = (previousLabel, requiredStatus) => {
      const previousKey = normalizeFieldLabel(formatProgressFieldLabel(previousLabel));
      const formattedStatus = this.formatRequiredStatusLabel(requiredStatus);
      return !(!previousKey || previousKey === this.getFieldStatusKey(formattedStatus) || this.isHiddenProgressField(formattedStatus.label)) && !!this.fieldStatus.fieldRequiredStatus.some(status => this.getFieldStatusKey(status) === previousKey) && (this.fieldStatus.fieldRequiredStatus = this.dedupeRequiredStatus([...this.fieldStatus.fieldRequiredStatus.filter(status => this.getFieldStatusKey(status) !== previousKey), formattedStatus]), this.fieldStatus.filledFields = this.fieldStatus.filledFields.filter(filledLabel => normalizeFieldLabel(filledLabel) !== previousKey), this.fieldStatus.missingFields = this.fieldStatus.missingFields.filter(missingLabel => normalizeFieldLabel(missingLabel) !== previousKey), this.fieldStatus.fieldItemResults && delete this.fieldStatus.fieldItemResults[previousKey], normalizeFieldLabel(this.fieldStatus.currentField ?? "") === previousKey && (this.fieldStatus.currentField = null), setFieldFocusRules(this.fieldStatus.fieldRequiredStatus), this.syncProgress(), true);
    };
    this.removeFieldStatus = label => {
      const targetKey = normalizeFieldLabel(label);
      if (!targetKey) return;
      const fieldStatus = this.fieldStatus;
      const matchesTarget = candidateLabel => normalizeFieldLabel(candidateLabel) === targetKey;
      if (fieldStatus.fieldRequiredStatus.some(status => matchesTarget(status.label)) || fieldStatus.filledFields.some(matchesTarget) || fieldStatus.missingFields.some(matchesTarget) || Object.keys(fieldStatus.fieldItemResults || {}).some(matchesTarget)) {
        fieldStatus.fieldRequiredStatus = fieldStatus.fieldRequiredStatus.filter(status => !matchesTarget(status.label));
        fieldStatus.filledFields = fieldStatus.filledFields.filter(filledLabel => !matchesTarget(filledLabel));
        fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => !matchesTarget(missingLabel));
        fieldStatus.fieldItemResults = Object.fromEntries(Object.entries(fieldStatus.fieldItemResults || {}).filter(([itemKey]) => !matchesTarget(itemKey)));
        if (fieldStatus.currentField && matchesTarget(fieldStatus.currentField)) fieldStatus.currentField = null;
        setFieldFocusRules(fieldStatus.fieldRequiredStatus);
        this.syncProgress();
      }
    };
    this.updateFieldRequiredStatus = requiredStatus => {
      if (this.isHiddenProgressField(requiredStatus)) return;
      const formattedStatus = this.formatRequiredStatusLabel(requiredStatus);
      const statusKey = this.getFieldStatusKey(formattedStatus);
      const existingIndex = this.fieldStatus.fieldRequiredStatus.findIndex(status => status.label === formattedStatus.label || !!statusKey && this.getFieldStatusKey(status) === statusKey);
      this.fieldStatus.fieldRequiredStatus = existingIndex !== -1 ? this.fieldStatus.fieldRequiredStatus.map((status, index) => index === existingIndex ? this.mergeRequiredStatus(status, formattedStatus) : status) : [...this.fieldStatus.fieldRequiredStatus, formattedStatus];
      updateFieldFocusRule(this.fieldStatus.fieldRequiredStatus[existingIndex !== -1 ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1]);
      const updatedStatus = this.fieldStatus.fieldRequiredStatus[existingIndex !== -1 ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1];
      this.sendProgressPatch({
        requiredField: {
          label: updatedStatus.label,
          required: updatedStatus.required,
          ...(updatedStatus.metadata ? {
            metadata: updatedStatus.metadata
          } : {})
        }
      });
    };
    this.replaceFieldRequiredStatus = requiredStatus => {
      if (this.isHiddenProgressField(requiredStatus)) {
        const hiddenKey = this.getFieldStatusKey(requiredStatus);
        if (this.fieldStatus.fieldRequiredStatus.some(status => this.getFieldStatusKey(status) === hiddenKey)) {
          this.fieldStatus.fieldRequiredStatus = this.fieldStatus.fieldRequiredStatus.filter(status => this.getFieldStatusKey(status) !== hiddenKey);
          setFieldFocusRules(this.fieldStatus.fieldRequiredStatus);
          this.syncProgress();
        }
        return;
      }
      const formattedStatus = this.formatRequiredStatusLabel(requiredStatus);
      const statusKey = this.getFieldStatusKey(formattedStatus);
      const existingIndex = this.fieldStatus.fieldRequiredStatus.findIndex(status => status.label === formattedStatus.label || !!statusKey && this.getFieldStatusKey(status) === statusKey);
      this.fieldStatus.fieldRequiredStatus = existingIndex !== -1 ? this.fieldStatus.fieldRequiredStatus.map((status, index) => index === existingIndex ? {
        ...status,
        ...formattedStatus,
        label: status.label || formattedStatus.label,
        required: formattedStatus.required
      } : status) : [...this.fieldStatus.fieldRequiredStatus, formattedStatus];
      updateFieldFocusRule(this.fieldStatus.fieldRequiredStatus[existingIndex !== -1 ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1]);
      const updatedStatus = this.fieldStatus.fieldRequiredStatus[existingIndex !== -1 ? existingIndex : this.fieldStatus.fieldRequiredStatus.length - 1];
      this.sendProgressPatch({
        requiredField: {
          label: updatedStatus.label,
          required: updatedStatus.required,
          ...(updatedStatus.metadata ? {
            metadata: updatedStatus.metadata
          } : {})
        }
      });
    };
    this.updateFilledProgress = label => {
      const displayLabel = formatProgressFieldLabel(label);
      this.fieldStatus.missingFields = this.fieldStatus.missingFields.filter(missingLabel => normalizeFieldLabel(missingLabel) !== normalizeFieldLabel(displayLabel));
      this.fieldStatus.filledFields = [...this.fieldStatus.filledFields.filter(filledLabel => normalizeFieldLabel(filledLabel) !== normalizeFieldLabel(displayLabel)), displayLabel];
      this.sendProgressPatch({
        ...this.completeCurrentField(displayLabel),
        fieldResult: {
          label: displayLabel,
          status: "filled"
        }
      });
    };
    this.updateMissedProgress = label => {
      const displayLabel = formatProgressFieldLabel(label);
      this.fieldStatus.filledFields = this.fieldStatus.filledFields.filter(filledLabel => normalizeFieldLabel(filledLabel) !== normalizeFieldLabel(displayLabel));
      this.fieldStatus.missingFields = [...this.fieldStatus.missingFields.filter(missingLabel => normalizeFieldLabel(missingLabel) !== normalizeFieldLabel(displayLabel)), displayLabel];
      this.sendProgressPatch({
        ...this.completeCurrentField(displayLabel),
        fieldResult: {
          label: displayLabel,
          status: "missing"
        }
      });
    };
    this.updateFieldItemProgress = (label, itemResult) => {
      const displayLabel = formatFieldLabelForDisplay(label);
      const fieldKey = normalizeFieldLabel(displayLabel);
      const itemResultSnapshot = {
        status: itemResult.status,
        requestedItems: [...itemResult.requestedItems],
        succeededItems: [...itemResult.succeededItems],
        failedItems: [...itemResult.failedItems]
      };
      this.fieldStatus.filledFields = this.fieldStatus.filledFields.filter(filledLabel => normalizeFieldLabel(filledLabel) !== fieldKey);
      this.fieldStatus.missingFields = this.fieldStatus.missingFields.filter(missingLabel => normalizeFieldLabel(missingLabel) !== fieldKey);
      this.fieldStatus.fieldItemResults = {
        ...this.fieldStatus.fieldItemResults,
        [fieldKey]: itemResultSnapshot
      };
      if (itemResult.status === "filled") this.fieldStatus.filledFields = [...this.fieldStatus.filledFields, displayLabel];else this.fieldStatus.missingFields = [...this.fieldStatus.missingFields, displayLabel];
      this.sendProgressPatch({
        ...this.completeCurrentField(displayLabel),
        fieldResult: {
          label: displayLabel,
          status: itemResult.status === "filled" ? "filled" : "missing",
          itemResult: itemResultSnapshot
        }
      });
    };
    this.replaceSectionResult = sectionResult => {
      this.writeSectionResult(sectionResult, true);
    };
    this.updateSectionResult = sectionResult => {
      this.writeSectionResult(sectionResult, false);
    };
    this.fieldStatus = {
      fieldRequiredStatus: [],
      missingFields: [],
      filledFields: [],
      fieldItemResults: {},
      currentField: null
    };
  }
  getFieldStatusKey(status) {
    return normalizeFieldLabel(status.label);
  }
  formatRequiredStatusLabel(status) {
    return {
      ...status,
      label: formatProgressFieldLabel(status.label, status.type)
    };
  }
  mergeRequiredStatus(existingStatus, incomingStatus) {
    const required = existingStatus.required === true || incomingStatus.required === true || existingStatus.required !== false && incomingStatus.required !== false && null;
    return {
      ...existingStatus,
      ...incomingStatus,
      label: existingStatus.label || incomingStatus.label,
      required
    };
  }
  isHiddenProgressField(field) {
    return HIDDEN_PROGRESS_FIELD_KEYS.has(normalizeFieldLabel(String(field?.label ?? ""))) && this.hiddenProgressFieldsVisibleWhen?.(field) !== true;
  }
  dedupeRequiredStatus(statuses) {
    const statusByKey = new Map();
    const dedupedStatuses = [];
    for (const status of statuses) {
      if (this.isHiddenProgressField(status)) continue;
      const formattedStatus = this.formatRequiredStatusLabel(status);
      const statusKey = this.getFieldStatusKey(formattedStatus);
      if (!statusKey) {
        dedupedStatuses.push(formattedStatus);
        continue;
      }
      const existingStatus = statusByKey.get(statusKey);
      if (!existingStatus) {
        statusByKey.set(statusKey, formattedStatus);
        dedupedStatuses.push(formattedStatus);
        continue;
      }
      const mergedStatus = this.mergeRequiredStatus(existingStatus, formattedStatus);
      statusByKey.set(statusKey, mergedStatus);
      const existingIndex = dedupedStatuses.indexOf(existingStatus);
      if (existingIndex !== -1) dedupedStatuses[existingIndex] = mergedStatus;
    }
    return dedupedStatuses;
  }
  completeCurrentField(label) {
    const currentField = this.fieldStatus.currentField;
    return currentField == null || normalizeFieldLabel(currentField) !== normalizeFieldLabel(label) ? {} : (this.fieldStatus.currentField = null, {
      currentField: null
    });
  }
  writeSectionResult(sectionResult, shouldReplace) {
    const formattedSection = {
      type: sectionResult.type,
      label: getSectionLabel(sectionResult.type),
      rows: sectionResult.rows.map(row => ({
        index: row.index,
        ...(row.title ? {
          title: row.title
        } : {}),
        ...(row.subtitle ? {
          subtitle: row.subtitle
        } : {}),
        status: row.status,
        fields: row.fields.map(field => ({
          label: formatFieldLabelForDisplay(field.label),
          ...(field.value ? {
            value: field.value
          } : {}),
          status: field.status,
          ...(typeof field.required === "boolean" ? {
            required: field.required
          } : {})
        }))
      }))
    };
    const sectionResults = this.fieldStatus.sectionResults ?? [];
    const existingIndex = sectionResults.findIndex(section => section.type === formattedSection.type);
    const nextSection = existingIndex === -1 || shouldReplace ? formattedSection : {
      ...formattedSection,
      rows: [...new Map([...sectionResults[existingIndex].rows, ...formattedSection.rows].map(row => [row.index, row])).values()].sort((rowA, rowB) => rowA.index - rowB.index)
    };
    this.fieldStatus.sectionResults = existingIndex === -1 ? [...sectionResults, nextSection] : sectionResults.map((section, index) => index === existingIndex ? nextSection : section);
    this.sendProgressPatch({
      sectionResults: this.fieldStatus.sectionResults
    });
  }
  clear() {
    this.fieldStatus = {
      fieldRequiredStatus: [],
      missingFields: [],
      filledFields: [],
      fieldItemResults: {},
      currentField: null
    };
    this.progressSessionId = createAutofillProgressSessionId();
    this.hasSentProgressSnapshot = false;
    clearFieldFocusRules();
  }
  generateFinalProgress() {
    return {
      fieldRequiredStatus: this.fieldStatus.fieldRequiredStatus.map(status => pick(status, ["label", "required", "metadata"])),
      filledFields: this.fieldStatus.filledFields,
      missingFields: this.fieldStatus.missingFields,
      fieldItemResults: Object.fromEntries(Object.entries(this.fieldStatus.fieldItemResults ?? {}).map(([fieldKey, itemResult]) => [fieldKey, {
        status: itemResult.status,
        requestedItems: [...itemResult.requestedItems],
        succeededItems: [...itemResult.succeededItems],
        failedItems: [...itemResult.failedItems]
      }])),
      ...(this.fieldStatus.sectionResults ? {
        sectionResults: this.fieldStatus.sectionResults.map(section => ({
          type: section.type,
          label: section.label,
          rows: section.rows.map(row => ({
            index: row.index,
            ...(row.title ? {
              title: row.title
            } : {}),
            ...(row.subtitle ? {
              subtitle: row.subtitle
            } : {}),
            status: row.status,
            fields: row.fields.map(field => ({
              label: field.label,
              ...(field.value ? {
                value: field.value
              } : {}),
              status: field.status,
              ...(typeof field.required === "boolean" ? {
                required: field.required
              } : {})
            }))
          }))
        }))
      } : {})
    };
  }
}
