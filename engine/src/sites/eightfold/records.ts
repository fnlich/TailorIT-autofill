import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getCareerHubActiveStep } from "./steps";
import { COMMITTED_VALUE_ATTRIBUTE, RECORDS_MAX_POLL_ATTEMPTS, DEFAULT_PAUSE_MS, FIELD_CONTAINER_SELECTOR, FIELD_LABELS, CONTROL_IDS, LISTBOX_IDS } from "../../constants/sites/eightfold";
import { MONTH_NAMES } from "../../constants/sites/shared";
function pause(delayMs = DEFAULT_PAUSE_MS) {
  return new Promise(resolve => setTimeout(resolve, delayMs));
}
async function pauseWithCheckpoint(pauseFn) {
  checkpoint();
  await pauseFn();
  checkpoint();
}
function normalizeText(value) {
  const firstValue = Array.isArray(value) ? value.find(item => String(item ?? "").trim()) : value;
  return String(firstValue ?? "").replace(/\s+/g, " ").trim();
}
function pickFirstValue(record, keys) {
  for (const key of keys) {
    const value = record[key];
    if (normalizeText(value)) return value;
  }
}
function pickFromDates(record, keys) {
  const dates = record.dates ?? record.Dates;
  return dates && typeof dates === "object" ? pickFirstValue(dates, keys) : undefined;
}
function isTruthyFlag(value) {
  return value === true || value === 1 || /^(?:true|yes|1|current|present)$/i.test(normalizeText(value));
}
function parseMonthYear(value) {
  const text = normalizeText(value);
  if (!text) return {
    month: "",
    year: "",
    valid: false
  };
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  if (isoMatch) {
    const monthNumber = Number(isoMatch[2]);
    const day = isoMatch[3] ? Number(isoMatch[3]) : 1;
    const daysInMonth = new Date(Number(isoMatch[1]), monthNumber, 0).getDate();
    return monthNumber >= 1 && monthNumber <= 12 && day >= 1 && day <= daysInMonth ? {
      month: MONTH_NAMES[monthNumber - 1],
      year: isoMatch[1],
      valid: true
    } : {
      month: "",
      year: "",
      valid: false
    };
  }
  const monthNameMatch = text.match(/^([A-Za-z]{3,9})[\s,/-]+(\d{4})$/);
  if (monthNameMatch) {
    const monthToken = monthNameMatch[1].toLowerCase();
    const monthIndex = MONTH_NAMES.findIndex(monthName => {
      const lowerMonthName = monthName.toLowerCase();
      return lowerMonthName === monthToken || monthToken.length === 3 && lowerMonthName.slice(0, 3) === monthToken;
    });
    if (monthIndex >= 0) return {
      month: MONTH_NAMES[monthIndex],
      year: monthNameMatch[2],
      valid: true
    };
  }
  return {
    month: "",
    year: "",
    valid: false
  };
}
function parseYear(value) {
  const text = normalizeText(value);
  if (!text) return {
    year: "",
    valid: false
  };
  if (/^\d{4}$/.test(text)) return {
    year: text,
    valid: true
  };
  const parsedDate = parseMonthYear(text);
  return {
    year: parsedDate.year,
    valid: parsedDate.valid
  };
}
function getRecordDate(record, boundary) {
  const boundaryLabel = boundary === "start" ? "Start" : "End";
  const rawDate = pickFirstValue(record, [boundaryLabel, `${boundaryLabel} Date`, `${boundary}Date`, `${boundary}_date`, boundary === "end" ? "Completion Date" : "", boundary === "end" ? "completionDate" : "", boundary === "end" ? "completion_date" : ""]) ?? pickFromDates(record, [`${boundary}Date`, `${boundary}_date`, boundary === "end" ? "completionDate" : "", boundary === "end" ? "completion_date" : ""]);
  if (normalizeText(rawDate)) return parseMonthYear(rawDate);
  const rawMonth = pickFirstValue(record, [`${boundaryLabel} Month`, `${boundaryLabel} Date - Month`, `${boundary}Month`]);
  const rawYear = pickFirstValue(record, [`${boundaryLabel} Year`, `${boundaryLabel} Date - Year`, `${boundary}Year`]);
  return normalizeText(rawMonth) || normalizeText(rawYear) ? parseMonthYear(`${normalizeText(rawMonth)} ${normalizeText(rawYear)}`) : {
    month: "",
    year: "",
    valid: false
  };
}
function hasRecordDate(record, boundary) {
  const boundaryLabel = boundary === "start" ? "Start" : "End";
  return !!normalizeText(pickFirstValue(record, [boundaryLabel, `${boundaryLabel} Date`, `${boundary}Date`, `${boundary}_date`, `${boundaryLabel} Month`, `${boundaryLabel} Year`, `${boundaryLabel} Date - Month`, `${boundaryLabel} Date - Year`, `${boundary}Month`, `${boundary}Year`, boundary === "end" ? "Completion Date" : "", boundary === "end" ? "completionDate" : "", boundary === "end" ? "completion_date" : ""]) ?? pickFromDates(record, [`${boundary}Date`, `${boundary}_date`, boundary === "end" ? "completionDate" : "", boundary === "end" ? "completion_date" : ""]));
}
export function normalizeCareerHubExperienceRecords(records = []) {
  return records.map(record => {
    const startDate = getRecordDate(record, "start");
    const isCurrent = isTruthyFlag(pickFirstValue(record, ["isCurrent", "is_current", "Current Job", "Current Employer", "Currently in this role", "This is your current job"]) ?? pickFromDates(record, ["isCurrent", "is_current"]));
    const endDate = isCurrent ? {
      month: "",
      year: "",
      valid: true
    } : getRecordDate(record, "end");
    const isEndDateValid = isCurrent || !hasRecordDate(record, "end") || endDate.valid;
    const isDateRangeValid = isCurrent || !endDate.month || !endDate.year || 12 * Number(startDate.year) + MONTH_NAMES.indexOf(startDate.month) <= 12 * Number(endDate.year) + MONTH_NAMES.indexOf(endDate.month);
    return {
      kind: "experience",
      role: normalizeText(pickFirstValue(record, ["role", "Role", "title", "Title", "Job Title", "Position", "jobTitle", "job_title"])),
      organization: normalizeText(pickFirstValue(record, ["organization", "Organization", "company", "Company", "companyName", "Company Name", "Employer", "Employer Name", "Employer name", "employer"])),
      location: normalizeText(pickFirstValue(record, ["location", "Location"])),
      startMonth: startDate.month,
      startYear: startDate.year,
      endMonth: endDate.month,
      endYear: endDate.year,
      isCurrent,
      description: normalizeText(pickFirstValue(record, ["description", "Description", "jobDescription", "Job Description"])),
      valid: !!startDate.valid && isEndDateValid && isDateRangeValid && !!normalizeText(pickFirstValue(record, ["role", "Role", "title", "Title", "Job Title", "Position", "jobTitle", "job_title"])) && !!normalizeText(pickFirstValue(record, ["organization", "Organization", "company", "Company", "companyName", "Company Name", "Employer", "Employer Name", "Employer name", "employer"]))
    };
  });
}
export function normalizeCareerHubEducationRecords(records = []) {
  return records.map(record => {
    const rawStartDate = pickFirstValue(record, ["Start", "Start Date", "startDate", "start_date"]) ?? pickFromDates(record, ["startDate", "start_date"]);
    const rawEndDate = pickFirstValue(record, ["End", "End Date", "endDate", "end_date", "Completion Date", "Graduation Date", "completionDate", "completion_date"]) ?? pickFromDates(record, ["endDate", "end_date", "completionDate", "completion_date"]);
    const startYear = parseYear(rawStartDate);
    const endYear = normalizeText(rawEndDate) ? parseYear(rawEndDate) : {
      year: "",
      valid: true
    };
    const school = normalizeText(pickFirstValue(record, ["school", "School", "School Name", "School or University", "University", "Institution", "College", "organization"]));
    return {
      kind: "education",
      school,
      degree: normalizeText(pickFirstValue(record, ["degree", "Degree", "Degree Type", "accreditation", "Accreditation"])),
      major: normalizeText(pickFirstValue(record, ["major", "Major", "rawMajor", "Field of Study", "discipline", "Discipline", "Study"])),
      startYear: startYear.year,
      endYear: endYear.year,
      description: normalizeText(pickFirstValue(record, ["description", "Description", "activities"])),
      valid: !!school && startYear.valid && endYear.valid && (!endYear.year || Number(startYear.year) <= Number(endYear.year))
    };
  });
}
function normalizeComparable(text) {
  return text.normalize("NFKC").toLocaleLowerCase().replace(/\bjanuary\b|\bjan\b/g, "01").replace(/\bfebruary\b|\bfeb\b/g, "02").replace(/\bmarch\b|\bmar\b/g, "03").replace(/\bapril\b|\bapr\b/g, "04").replace(/\bmay\b/g, "05").replace(/\bjune\b|\bjun\b/g, "06").replace(/\bjuly\b|\bjul\b/g, "07").replace(/\baugust\b|\baug\b/g, "08").replace(/\bseptember\b|\bsep\b|\bsept\b/g, "09").replace(/\boctober\b|\boct\b/g, "10").replace(/\bnovember\b|\bnov\b/g, "11").replace(/\bdecember\b|\bdec\b/g, "12").replace(/\s+/g, " ").trim();
}
function getOptionText(option) {
  return normalizeText(option.getAttribute?.("title") || option.text || option.textContent);
}
function setControlValue(control, value) {
  control.value = value;
  if (control.dispatchEvent && typeof Event !== "undefined") {
    control.dispatchEvent(new Event("input", {
      bubbles: true,
      composed: true
    }));
    control.dispatchEvent(new Event("change", {
      bubbles: true,
      composed: true
    }));
  }
}
function restoreControl(getControl, fallbackControl, originalValue, originalMarker) {
  try {
    const control = getControl() ?? fallbackControl;
    if (control.value !== originalValue) setControlValue(control, originalValue);
    if (originalMarker === null) control.removeAttribute?.(COMMITTED_VALUE_ATTRIBUTE);else control.setAttribute?.(COMMITTED_VALUE_ATTRIBUTE, originalMarker);
    if (control.dispatchEvent && typeof KeyboardEvent !== "undefined") control.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      composed: true
    }));
    control.blur?.();
  } catch {
    try {
      fallbackControl.blur?.();
    } catch {}
  }
}
export async function commitCareerHubExactOption(getControl, targetValue, options: Record<string, any> = {}) {
  checkpoint();
  const pauseFn = options.pause ?? pause;
  const isValid = options.isValid ?? (() => true);
  const initialControl = getControl();
  const originalValue = initialControl?.value ?? "";
  if (!initialControl || !normalizeComparable(targetValue) || !isValid()) return false;
  const originalMarker = initialControl.getAttribute?.(COMMITTED_VALUE_ATTRIBUTE) ?? null;
  let listenedControl = null;
  let handleValueChange = null;
  try {
    initialControl.focus?.();
    setControlValue(initialControl, targetValue);
    let control = initialControl;
    let matchingOptions = [];
    for (let attempt = 0; attempt < RECORDS_MAX_POLL_ATTEMPTS; attempt += 1) {
      if (!isValid()) return false;
      matchingOptions = (control = getControl() ?? control).options.filter(option => normalizeComparable(getOptionText(option)) === normalizeComparable(targetValue));
      if (matchingOptions.length === 1) break;
      await pauseWithCheckpoint(pauseFn);
    }
    if (matchingOptions.length !== 1 || !isValid()) {
      let resetControl = getControl() ?? control;
      let stableResetCount = 0;
      for (let resetAttempt = 0; resetAttempt < RECORDS_MAX_POLL_ATTEMPTS && isValid(); resetAttempt += 1) {
        if (resetControl.value !== originalValue) setControlValue(resetControl, originalValue);
        await pauseWithCheckpoint(pauseFn);
        const refreshedControl = getControl() ?? resetControl;
        stableResetCount = refreshedControl === resetControl && refreshedControl.value === originalValue ? stableResetCount + 1 : 0;
        resetControl = refreshedControl;
        if (stableResetCount >= 2) break;
      }
      return false;
    }
    const wasSelectedBefore = matchingOptions[0].getAttribute?.("aria-selected") === "true" || matchingOptions[0].getAttribute?.("data-selected") === "true";
    let hasValueChanged = false;
    handleValueChange = () => {
      hasValueChanged = true;
    };
    listenedControl = control;
    control.addEventListener?.("input", handleValueChange);
    control.addEventListener?.("change", handleValueChange);
    checkpoint();
    if (matchingOptions[0].dispatchEvent && typeof MouseEvent !== "undefined") {
      matchingOptions[0].dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        composed: true
      }));
      matchingOptions[0].dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        composed: true
      }));
    }
    checkpoint();
    matchingOptions[0].click();
    for (let confirmAttempt = 0; confirmAttempt < RECORDS_MAX_POLL_ATTEMPTS; confirmAttempt += 1) {
      if (!isValid()) return false;
      control = getControl() ?? control;
      const isSelectedNow = matchingOptions[0].getAttribute?.("aria-selected") === "true" || matchingOptions[0].getAttribute?.("data-selected") === "true";
      if ((hasValueChanged || !wasSelectedBefore && isSelectedNow) && normalizeComparable(control.value) === normalizeComparable(targetValue) && control.options.filter(remainingOption => normalizeComparable(getOptionText(remainingOption)) === normalizeComparable(targetValue)).length === 0) {
        control.blur?.();
        return true;
      }
      await pauseWithCheckpoint(pauseFn);
    }
    let revertControl = getControl() ?? control;
    let stableRevertCount = 0;
    for (let revertAttempt = 0; revertAttempt < RECORDS_MAX_POLL_ATTEMPTS && isValid(); revertAttempt += 1) {
      if (revertControl.value !== originalValue) setControlValue(revertControl, originalValue);
      await pauseWithCheckpoint(pauseFn);
      const refreshedRevertControl = getControl() ?? revertControl;
      stableRevertCount = refreshedRevertControl === revertControl && refreshedRevertControl.value === originalValue ? stableRevertCount + 1 : 0;
      revertControl = refreshedRevertControl;
      if (stableRevertCount >= 2) break;
    }
    return false;
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) restoreControl(getControl, initialControl, originalValue, originalMarker);
    throw error;
  } finally {
    if (listenedControl && handleValueChange) {
      listenedControl.removeEventListener?.("input", handleValueChange);
      listenedControl.removeEventListener?.("change", handleValueChange);
    }
  }
}
function readDetailEntries(detailsElement) {
  const entries = [];
  for (const child of Array.from(detailsElement.children)) {
    const ariaLabel = normalizeText(child.getAttribute("aria-label"));
    const labelElement = child.querySelector('label, dt, .label, [class*="label"]');
    const valueElement = child.querySelector('dd, .value, [class*="value"]');
    let label = ariaLabel || normalizeText(labelElement?.textContent);
    let value = normalizeText(valueElement?.textContent);
    if (!value && ariaLabel) value = normalizeText(child.textContent);
    if (!label && labelElement) label = normalizeText(labelElement.textContent);
    const labelValueMatch = label.match(/^([^:]+):\s*(.+)$/);
    if (labelValueMatch && (!value || normalizeComparable(value) === normalizeComparable(label))) {
      label = normalizeText(labelValueMatch[1]);
      value = normalizeText(labelValueMatch[2]);
    }
    if (label && value) entries.push({
      label,
      value
    });
  }
  return entries;
}
function findDetailValue(entries, patterns) {
  const matches = entries.filter(({
    label
  }) => patterns.some(pattern => pattern.test(normalizeLabel(label))));
  return matches.length === 1 ? matches[0].value : "";
}
function normalizeLabel(label) {
  return label.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}
function toMonthName(value) {
  if (!value) return "";
  const monthName = MONTH_NAMES.find(month => normalizeComparable(month) === normalizeComparable(value));
  return monthName || parseMonthYear(value).month;
}
function toYear(value) {
  return value ? parseYear(value).year : "";
}
function buildExperienceSnapshotFields(role, entries) {
  const startDate = findDetailValue(entries, [/^start date$/]);
  const endDate = findDetailValue(entries, [/^end date$/, /^end date or expected$/]);
  const currentFlag = findDetailValue(entries, [/^currently in this role$/, /^current role$/, /^current$/]);
  return {
    role,
    organization: findDetailValue(entries, [/^company$/, /^organization$/, /^employer$/, /^work$/]),
    location: findDetailValue(entries, [/^location$/]),
    startMonth: toMonthName(findDetailValue(entries, [/^start date month$/, /^start month$/]) || startDate),
    startYear: toYear(findDetailValue(entries, [/^start date year$/, /^start year$/]) || startDate),
    endMonth: toMonthName(findDetailValue(entries, [/^end date month$/, /^end month$/]) || endDate),
    endYear: toYear(findDetailValue(entries, [/^end date year$/, /^end date or expected year$/, /^end year$/]) || endDate),
    isCurrent: isTruthyFlag(currentFlag),
    description: findDetailValue(entries, [/^description$/])
  };
}
function buildEducationSnapshotFields(school, entries) {
  return {
    school,
    degree: findDetailValue(entries, [/^degree$/]),
    major: findDetailValue(entries, [/^major$/, /^field of study$/, /^discipline$/]),
    startYear: toYear(findDetailValue(entries, [/^start date year$/, /^start year$/, /^start date$/])),
    endYear: toYear(findDetailValue(entries, [/^end date year$/, /^end date or expected year$/, /^end year$/, /^end date$/])),
    description: findDetailValue(entries, [/^description$/])
  };
}
export function getCareerHubRecordSnapshots(kind, root = document) {
  if (getCareerHubActiveStep(root) !== kind) return [];
  const snapshots = [];
  for (const fieldContainer of Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR))) {
    if (!isVisible(fieldContainer)) continue;
    const card = fieldContainer.querySelector(".info-card.infoCard-3PHA5") ?? fieldContainer.querySelector(".info-card-container") ?? fieldContainer.querySelector(".info-card");
    if (!isVisible(card)) continue;
    const editButtons = typeof card.querySelectorAll === "function" ? Array.from(card.querySelectorAll('button[aria-label^="Edit "]')) : [];
    const visibleEditButtons = editButtons.filter(isVisible);
    const identities = Array.from(new Set(visibleEditButtons.map(button => button.getAttribute("aria-label") ?? "").filter(ariaLabel => ariaLabel.startsWith("Edit ")).map(editLabel => normalizeText(editLabel.slice(5))).filter(Boolean)));
    if (identities.length !== 1) continue;
    const identity = identities[0];
    if (!identity) continue;
    const detailsElement = card.querySelector(".details");
    if (!isVisible(detailsElement)) continue;
    const fields: Record<string, any> = kind === "experience" ? buildExperienceSnapshotFields(identity, readDetailEntries(detailsElement)) : buildEducationSnapshotFields(identity, readDetailEntries(detailsElement));
    snapshots.push({
      kind,
      identity,
      organization: kind === "education" ? identity : fields.organization,
      fields,
      card
    });
  }
  return snapshots;
}
function getRecordIdentity(record) {
  return record.kind === "experience" ? record.role : record.school;
}
function getRecordOrganization(record) {
  return record.kind === "experience" ? record.organization : record.school;
}
function isSameRecordIdentity(snapshot, record) {
  return normalizeComparable(snapshot.identity) === normalizeComparable(getRecordIdentity(record)) && normalizeComparable(snapshot.organization) === normalizeComparable(getRecordOrganization(record));
}
function matchesField(actual, expected) {
  return !expected || normalizeComparable(normalizeText(actual)) === normalizeComparable(expected);
}
function snapshotMatchesRecord(snapshot, record) {
  if (!isSameRecordIdentity(snapshot, record)) return false;
  if (record.kind === "experience") {
    if (snapshot.kind !== "experience") return false;
    const experienceFields = snapshot.fields;
    return matchesField(experienceFields.role, record.role) && matchesField(experienceFields.organization, record.organization) && matchesField(experienceFields.location, record.location) && matchesField(experienceFields.startMonth, record.startMonth) && matchesField(experienceFields.startYear, record.startYear) && experienceFields.isCurrent === record.isCurrent && matchesField(experienceFields.description, record.description) && (record.isCurrent || matchesField(experienceFields.endMonth, record.endMonth) && matchesField(experienceFields.endYear, record.endYear));
  }
  if (snapshot.kind !== "education") return false;
  const educationFields = snapshot.fields;
  return matchesField(educationFields.school, record.school) && matchesField(educationFields.degree, record.degree) && matchesField(educationFields.major, record.major) && matchesField(educationFields.startYear, record.startYear) && matchesField(educationFields.endYear, record.endYear) && matchesField(educationFields.description, record.description);
}
function isOnStep(runtime, step) {
  return runtime.getStep() === step;
}
async function runWithCheckpoint(action) {
  checkpoint();
  const result = await action();
  checkpoint();
  return result;
}
async function fillExperienceRecord(runtime, record, step) {
  const requiredFields = [["role", record.role], ["organization", record.organization], ["startMonth", record.startMonth], ["startYear", record.startYear]];
  for (const [fieldName, fieldValue] of requiredFields) {
    if (!isOnStep(runtime, step)) return false;
    const isFilled = await runWithCheckpoint(() => runtime.fillExact(fieldName, fieldValue));
    if (!isFilled || !isOnStep(runtime, step)) return false;
  }
  if (record.location && isOnStep(runtime, step)) await runWithCheckpoint(() => runtime.fillExact("location", record.location));
  if (record.description && isOnStep(runtime, step)) await runWithCheckpoint(() => runtime.fillText("description", record.description));
  if (!isOnStep(runtime, step) || !(await runWithCheckpoint(() => runtime.setCheckbox("isCurrent", record.isCurrent))) || !isOnStep(runtime, step)) return false;
  if (!record.isCurrent) {
    if (record.endMonth) await runWithCheckpoint(() => runtime.fillExact("endMonth", record.endMonth));
    if (!isOnStep(runtime, step)) return false;
    if (record.endYear) await runWithCheckpoint(() => runtime.fillExact("endYear", record.endYear));
  }
  return isOnStep(runtime, step);
}
async function fillEducationRecord(runtime, record, step) {
  return !!((await runWithCheckpoint(() => runtime.fillExact("school", record.school))) && isOnStep(runtime, step) && (await runWithCheckpoint(() => runtime.fillExact("startYear", record.startYear))) && isOnStep(runtime, step)) && (record.degree && (await runWithCheckpoint(() => runtime.fillExact("degree", record.degree))), !!isOnStep(runtime, step) && (record.major && (await runWithCheckpoint(() => runtime.fillExact("major", record.major))), !!isOnStep(runtime, step) && (record.endYear && (await runWithCheckpoint(() => runtime.fillExact("endYear", record.endYear))), !!isOnStep(runtime, step) && (record.description && (await runWithCheckpoint(() => runtime.fillText("description", record.description))), isOnStep(runtime, step)))));
}
export async function fillCareerHubRecords(kind, rawRecords, options: Record<string, any> = {}) {
  const root = options.root ?? (typeof document !== "undefined" ? document : {});
  const runtime = options.runtime ?? createCareerHubRuntime(root, options.pause);
  const step = kind;
  const records = kind === "experience" ? normalizeCareerHubExperienceRecords(rawRecords) : normalizeCareerHubEducationRecords(rawRecords);
  const results = [];
  const sectionReporter = options.sectionReporter;
  const focusRules = [];
  const sectionKey = kind === "experience" ? "employment" : "education";
  for (const [index, record] of records.entries()) {
    const row = sectionReporter?.ensureRow(index, {
      ...record,
      ...(record.kind === "education" ? {
        School: (record as any).school
      } : {
        Company: (record as any).organization
      })
    });
    const fieldEntries = Object.entries(record).filter(([fieldName, fieldValue]) => FIELD_LABELS[fieldName] && (typeof fieldValue === "boolean" || !!fieldValue));
    const childRules = sectionReporter ? fieldEntries.map(([fieldName]) => ({
      label: FIELD_LABELS[fieldName],
      type: FIELD_TYPE.TEXT
    })) : [];
    const updateFocusRules = (isEditing, cardElement?) => {
      if (sectionReporter) {
        focusRules[index] = {
          type: kind === "experience" ? FIELD_TYPE.EMPLOYMENT : FIELD_TYPE.EDUCATION,
          label: kind === "experience" ? "Experience" : "Education",
          $input: cardElement,
          children: childRules.map((childRule, childIndex) => ({
            ...childRule,
            $input: isEditing ? runtime.getFieldTarget?.(fieldEntries[childIndex][0]) : undefined
          }))
        };
        setSectionResultFocusRules(sectionKey, focusRules);
      }
    };
    const finalizeRow = (isCommitted, card?) => {
      if (sectionReporter && row) {
        for (const field of row.fields) sectionReporter.updateField(row, field.label, field.value, field.status === "skipped" ? "skipped" : isCommitted ? field.status === "pending" ? "filled" : field.status : "missed");
        updateFocusRules(false, card);
        sectionReporter.emit();
      }
    };
    if (sectionReporter && row) {
      for (const [fieldName, fieldValue] of fieldEntries) sectionReporter.updateField(row, FIELD_LABELS[fieldName], String(fieldValue), "pending");
      sectionReporter.emit();
    }
    const trackField = async (fieldName, fieldValue, action) => {
      try {
        const isFilled = await action();
        if (sectionReporter && row) {
          sectionReporter.updateField(row, FIELD_LABELS[fieldName] ?? fieldName, String(fieldValue), isFilled ? "filled" : "missed");
          updateFocusRules(true);
          sectionReporter.emit();
        }
        return isFilled;
      } catch (error) {
        if (sectionReporter && row) {
          sectionReporter.updateField(row, FIELD_LABELS[fieldName] ?? fieldName, String(fieldValue), error instanceof SkippedError ? "skipped" : "missed");
          sectionReporter.emit();
        }
        throw error;
      }
    };
    const reportingRuntime = sectionReporter ? {
      ...runtime,
      getStep: () => runtime.getStep(),
      fillText: (fieldName, text) => trackField(fieldName, text, () => runtime.fillText(fieldName, text)),
      fillExact: (fieldName, value) => trackField(fieldName, value, () => runtime.fillExact(fieldName, value)),
      setCheckbox: (fieldName, checked) => trackField(fieldName, checked, () => runtime.setCheckbox(fieldName, checked))
    } : runtime;
    if (!record.valid) {
      results.push({
        committed: false,
        mode: "invalid"
      });
      finalizeRow(false);
      continue;
    }
    if (runtime.getStep() !== step) {
      results.push({
        committed: false,
        mode: "aborted"
      });
      finalizeRow(false);
      continue;
    }
    const snapshots = runtime.getSnapshots(kind);
    const matchingSnapshot = snapshots.find(snapshot => snapshotMatchesRecord(snapshot, record));
    if (matchingSnapshot) {
      results.push({
        committed: true,
        mode: "existing"
      });
      finalizeRow(true, matchingSnapshot.card);
      continue;
    }
    const identityMatches = snapshots.filter(snapshot => isSameRecordIdentity(snapshot, record));
    const mode = identityMatches.length === 1 ? "edit" : "add";
    const existingSnapshot = identityMatches.length === 1 ? identityMatches[0] : undefined;
    let hasBegun = false;
    let hasStartedBegin = false;
    const resultCountBefore = results.length;
    try {
      if (!(hasBegun = await runWithCheckpoint(() => {
        hasStartedBegin = true;
        return runtime.begin(record, mode, existingSnapshot);
      }))) {
        results.push({
          committed: false,
          mode
        });
        continue;
      }
      updateFocusRules(true);
      if (runtime.getStep() !== step) {
        results.push({
          committed: false,
          mode: "aborted"
        });
        continue;
      }
      const isRecordFilled = record.kind === "experience" ? await fillExperienceRecord(reportingRuntime, record, step) : await fillEducationRecord(reportingRuntime, record, step);
      if (!isRecordFilled || runtime.getStep() !== step) {
        results.push({
          committed: false,
          mode: runtime.getStep() === step ? mode : "aborted"
        });
        continue;
      }
      results.push({
        committed: await runWithCheckpoint(() => runtime.save(record)),
        mode
      });
    } catch (error) {
      if (hasStartedBegin && (error instanceof CancelledError || error instanceof SkippedError)) try {
        await runtime.cleanupInterruptedRun?.(record, mode, existingSnapshot);
      } catch {}
      throw error;
    } finally {
      const isRecordCommitted = results.length > resultCountBefore && results[results.length - 1].committed;
      const committedCard = sectionReporter && isRecordCommitted ? runtime.getSnapshots(kind).find(snapshot => snapshotMatchesRecord(snapshot, record))?.card : undefined;
      finalizeRow(isRecordCommitted, committedCard);
    }
  }
  return results;
}
function isVisible(element) {
  return !!(element?.isConnected && !element.hidden && element.getAttribute("aria-hidden") !== "true" && (!element.getClientRects || element.getClientRects().length > 0));
}
function getControlLabel(control, root) {
  const ariaLabel = normalizeText(control.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;
  const controlId = control.getAttribute("id");
  if (controlId) {
    for (const label of Array.from(root.querySelectorAll("label"))) if (label.getAttribute("for") === controlId) return normalizeText(label.textContent);
  }
  return normalizeText(control.closest("label")?.textContent);
}
function findButtonByLabel(root, label) {
  const buttons = Array.from(root.querySelectorAll("button")).filter(isVisible).filter(button => {
    const buttonLabel = normalizeText(button.getAttribute("aria-label")) || normalizeText(button.textContent);
    return normalizeComparable(buttonLabel) === normalizeComparable(label);
  });
  return buttons.length === 1 ? buttons[0] : null;
}
function hasCardWithMultipleEditButtons(root) {
  return Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR)).some(fieldContainer => {
    if (!isVisible(fieldContainer)) return false;
    const card = fieldContainer.querySelector(".info-card.infoCard-3PHA5") ?? fieldContainer.querySelector(".info-card-container") ?? fieldContainer.querySelector(".info-card");
    return !!isVisible(card) && Array.from(card.querySelectorAll('button[aria-label^="Edit "]')).filter(isVisible).length > 1;
  });
}
function setNativeValue(control, value) {
  const prototype = typeof HTMLInputElement !== "undefined" && control instanceof HTMLInputElement ? HTMLInputElement.prototype : typeof HTMLTextAreaElement !== "undefined" ? HTMLTextAreaElement.prototype : null;
  const valueSetter = prototype ? Object.getOwnPropertyDescriptor(prototype, "value")?.set : undefined;
  if (valueSetter) valueSetter.call(control, value);else control.value = value;
}
function setInputValue(control, value) {
  setNativeValue(control, value);
  control.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  control.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
}
function findElementById(root, id) {
  return Array.from(root.querySelectorAll("[id]")).find(element => element.getAttribute("id") === id) ?? null;
}
function createCareerHubRuntime(root, pauseFn = pause) {
  let editedSnapshot;
  let activeKind = null;
  let anchorControlId = null;
  let activeEditor = null;
  let didOpenBlankEditor = false;
  let beginState = null;
  const originalControlStates = new Map();
  const isOnActiveStep = () => !!activeKind && getCareerHubActiveStep(root) === activeKind;
  const getEditor = () => {
    if (!isOnActiveStep() || !anchorControlId) return null;
    const editors = Array.from(root.querySelectorAll(`#${anchorControlId}`)).filter(isVisible).map(anchor => anchor.closest('form, [role="dialog"], .fieldContainer-3aJo0') ?? anchor.parentElement).filter(container => isVisible(container));
    return editors.length === 1 ? editors[0] : null;
  };
  const getFieldControl = fieldName => {
    const editor = getEditor();
    if (!editor) return null;
    if (CONTROL_IDS[fieldName]) {
      const control = editor.querySelector(`#${CONTROL_IDS[fieldName]}`);
      return isVisible(control) ? control : null;
    }
    const comboboxLabels = {
      startMonth: ["Start date, Month"],
      startYear: ["Start date, Year"],
      endMonth: ["End date, Month"],
      endYear: ["End date, Year", "End date (or expected), Year"]
    };
    const expectedLabels = comboboxLabels[fieldName] ?? [];
    const comboboxes = Array.from(editor.querySelectorAll('input[role="combobox"]')).filter(isVisible).filter(combobox => expectedLabels.some(expectedLabel => normalizeComparable(getControlLabel(combobox, editor)) === normalizeComparable(expectedLabel)));
    return comboboxes.length === 1 ? comboboxes[0] : null;
  };
  const getExactOptionControl = fieldName => {
    const input = getFieldControl(fieldName);
    if (!input) return null;
    const listboxId = normalizeText(input.getAttribute("aria-controls"));
    if (!listboxId || /\s/.test(listboxId) || LISTBOX_IDS[fieldName] && listboxId !== LISTBOX_IDS[fieldName]) return null;
    const listbox = findElementById(root, listboxId);
    const options = isVisible(listbox) ? Array.from(listbox.querySelectorAll('[role="option"]')) : [];
    return {
      get value() {
        return input.value;
      },
      set value(value) {
        setNativeValue(input, value);
      },
      options,
      getAttribute: name => input.getAttribute(name),
      setAttribute: (name, value) => input.setAttribute(name, value),
      removeAttribute: name => input.removeAttribute(name),
      focus: () => input.focus(),
      blur: () => input.blur(),
      dispatchEvent: event => input.dispatchEvent(event),
      addEventListener: (type, listener) => input.addEventListener(type, listener),
      removeEventListener: (type, listener) => input.removeEventListener(type, listener)
    };
  };
  const rememberOriginalState = (fieldName, control) => {
    if (!(!control || originalControlStates.has(fieldName))) originalControlStates.set(fieldName, {
      control,
      value: control.value,
      checked: typeof HTMLInputElement !== "undefined" && control instanceof HTMLInputElement && control.type === "checkbox" ? control.checked : undefined,
      marker: control.getAttribute(COMMITTED_VALUE_ATTRIBUTE)
    });
  };
  const isEditorEmpty = editor => Array.from(editor.querySelectorAll("input, textarea")).every(control => control instanceof HTMLInputElement && control.type === "checkbox" ? !control.checked : !control.value);
  const dismissControl = control => {
    if (typeof KeyboardEvent !== "undefined") control.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      composed: true
    }));
    control.blur();
  };
  return {
    getStep: () => getCareerHubActiveStep(root),
    getSnapshots: kind => getCareerHubRecordSnapshots(kind, root),
    getFieldTarget(fieldName) {
      if (fieldName === "description") return getEditor()?.querySelector("#description") ?? null;
      if (fieldName === "isCurrent") {
        const checkboxes = Array.from(getEditor()?.querySelectorAll('input[type="checkbox"]') ?? []).filter(isVisible).filter(checkbox => checkbox.value === "isCurrent" || normalizeComparable(getControlLabel(checkbox, getEditor())) === normalizeComparable("Currently in this role"));
        return checkboxes.length === 1 ? checkboxes[0] : null;
      }
      return getFieldControl(fieldName);
    },
    async begin(record, mode, snapshot) {
      activeKind = record.kind;
      anchorControlId = record.kind === "experience" ? "title" : "school";
      editedSnapshot = snapshot;
      activeEditor = null;
      didOpenBlankEditor = false;
      beginState = null;
      originalControlStates.clear();
      if (!isOnActiveStep() || mode === "add" && hasCardWithMultipleEditButtons(root)) return false;
      const editorBefore = getEditor();
      const triggerButton = mode === "edit" && snapshot?.card ? findButtonByLabel(snapshot.card, `Edit ${getRecordIdentity(record)}`) : findButtonByLabel(root, record.kind === "experience" ? "Add experience" : "Add Education");
      if (!triggerButton) return false;
      beginState = {
        mode,
        editorBefore
      };
      triggerButton.click();
      for (let attempt = 0; attempt < RECORDS_MAX_POLL_ATTEMPTS && isOnActiveStep(); attempt += 1) {
        const editor = getEditor();
        if (editor) {
          activeEditor = editor;
          didOpenBlankEditor = mode === "add" && editor !== editorBefore && isEditorEmpty(editor);
          return true;
        }
        await pauseWithCheckpoint(pauseFn);
      }
      return false;
    },
    async fillText(fieldName, text) {
      const editor = getEditor();
      if (!editor || !isOnActiveStep()) return false;
      const descriptionField = fieldName === "description" ? editor.querySelector("#description") : null;
      if (!isVisible(descriptionField)) return false;
      rememberOriginalState(fieldName, descriptionField);
      setInputValue(descriptionField, text);
      const currentDescriptionField = getEditor()?.querySelector("#description");
      return !!currentDescriptionField && isOnActiveStep() && currentDescriptionField.value === text;
    },
    fillExact: async (fieldName, value) => {
      rememberOriginalState(fieldName, getFieldControl(fieldName));
      return commitCareerHubExactOption(() => getExactOptionControl(fieldName), value, {
        pause: pauseFn,
        isValid: isOnActiveStep
      });
    },
    async setCheckbox(fieldName, checked) {
      if (fieldName !== "isCurrent") return false;
      const editor = getEditor();
      if (!editor || !isOnActiveStep()) return false;
      const checkboxes = Array.from(editor.querySelectorAll('input[type="checkbox"]')).filter(isVisible).filter(checkbox => checkbox.value === "isCurrent" || normalizeComparable(getControlLabel(checkbox, editor)) === normalizeComparable("Currently in this role"));
      if (checkboxes.length !== 1) return false;
      rememberOriginalState(fieldName, checkboxes[0]);
      if (checkboxes[0].checked !== checked) checkboxes[0].click();
      const currentEditor = getEditor();
      const currentCheckboxes = currentEditor ? Array.from(currentEditor.querySelectorAll('input[type="checkbox"]')).filter(currentCheckbox => currentCheckbox.value === "isCurrent" || normalizeComparable(getControlLabel(currentCheckbox, currentEditor)) === normalizeComparable("Currently in this role")) : [];
      return currentCheckboxes.length === 1 && currentCheckboxes[0].checked === checked && isOnActiveStep();
    },
    async save(record) {
      const editor = getEditor();
      if (!editor || !isOnActiveStep()) return false;
      const identity = getRecordIdentity(record);
      const saveLabels = record.kind === "education" ? ["Save School"] : editedSnapshot ? [`Save ${identity}`] : ["Save Role / Job Title"];
      const saveButtons = saveLabels.map(label => findButtonByLabel(editor, label)).filter(button => !!button);
      const uniqueSaveButtons = Array.from(new Set(saveButtons));
      if (uniqueSaveButtons.length !== 1) return false;
      uniqueSaveButtons[0].click();
      for (let attempt = 0; attempt < RECORDS_MAX_POLL_ATTEMPTS && isOnActiveStep(); attempt += 1) {
        const isEditorClosed = !getEditor();
        const hasMatchingSnapshot = getCareerHubRecordSnapshots(record.kind, root).some(snapshot => snapshotMatchesRecord(snapshot, record));
        if (isEditorClosed && hasMatchingSnapshot) return true;
        await pauseWithCheckpoint(pauseFn);
      }
      return false;
    },
    cleanupInterruptedRun(record, mode) {
      const editor = activeEditor?.isConnected ? activeEditor : getEditor();
      for (const [fieldName, originalState] of originalControlStates) try {
        const currentControl = fieldName === "description" ? editor?.querySelector("#description") : fieldName === "isCurrent" ? editor?.querySelector('input[type="checkbox"][value="isCurrent"]') : getFieldControl(fieldName);
        const control = isVisible(currentControl ?? null) ? currentControl : originalState.control;
        if (originalState.checked !== undefined && control instanceof HTMLInputElement) {
          if (control.checked !== originalState.checked) control.click();
        } else if (control.value !== originalState.value) setInputValue(control, originalState.value);
        if (originalState.marker === null) control.removeAttribute(COMMITTED_VALUE_ATTRIBUTE);else control.setAttribute(COMMITTED_VALUE_ATTRIBUTE, originalState.marker);
        dismissControl(control);
      } catch {}
      const isBlankAddedEditor = !!(mode === "add" && beginState?.mode === "add" && editor && editor !== beginState.editorBefore && isEditorEmpty(editor));
      if (mode === "add" && editor && (didOpenBlankEditor || isBlankAddedEditor)) {
        const deleteButton = findButtonByLabel(editor, record.kind === "experience" ? "Delete Role / Job Title" : "Delete School");
        deleteButton?.click();
      }
    }
  };
}
