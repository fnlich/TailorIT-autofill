var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeCareerHubExperienceRecords",
    () => normalizeCareerHubExperienceRecords
  ),
  parcelHelpers.export(
    exports,
    "normalizeCareerHubEducationRecords",
    () => normalizeCareerHubEducationRecords
  ),
  parcelHelpers.export(exports, "commitCareerHubExactOption", () => commitCareerHubExactOption),
  parcelHelpers.export(
    exports,
    "getCareerHubRecordSnapshots",
    () => getCareerHubRecordSnapshots
  ),
  parcelHelpers.export(exports, "fillCareerHubRecords", () => fillCareerHubRecords);
var _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _steps = require("./steps");
let MAX_POLL_ATTEMPTS = 12,
  DEFAULT_PAUSE_MS = 25,
  FIELD_CONTAINER_SELECTOR = ".fieldContainer-3aJo0",
  COMMITTED_VALUE_ATTRIBUTE = "data-tailorit-careerhub-committed-value",
  MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"
  ];
function pause(delayMs = DEFAULT_PAUSE_MS) {
  return new Promise(resolve => setTimeout(resolve, delayMs))
}
async function pauseWithCheckpoint(pauseFn) {
  (0, _cancellation.checkpoint)(),
    await pauseFn(),
    (0, _cancellation.checkpoint)()
}
function normalizeText(value) {
  let firstValue = Array.isArray(value) ? value.find(item => String(item ?? "").trim()) : value;
  return String(firstValue ?? "").replace(/\s+/g, " ").trim()
}
function pickFirstValue(record, keys) {
  for (let key of keys) {
    let value = record[key];
    if (normalizeText(value)) return value
  }
}
function pickFromDates(record, keys) {
  let dates = record.dates ?? record.Dates;
  return dates && "object" == typeof dates ? pickFirstValue(dates, keys) : undefined
}
function isTruthyFlag(value) {
  return true === value || 1 === value || /^(?:true|yes|1|current|present)$/i.test(normalizeText(value))
}
function parseMonthYear(value) {
  let text = normalizeText(value);
  if (!text) return { month: "", year: "", valid: false };
  let isoMatch = text.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  if (isoMatch) {
    let monthNumber = Number(isoMatch[2]),
      day = isoMatch[3] ? Number(isoMatch[3]) : 1,
      daysInMonth = new Date(Number(isoMatch[1]), monthNumber, 0).getDate();
    return monthNumber >= 1 && monthNumber <= 12 && day >= 1 && day <= daysInMonth
      ? { month: MONTH_NAMES[monthNumber - 1], year: isoMatch[1], valid: true }
      : { month: "", year: "", valid: false }
  }
  let monthNameMatch = text.match(/^([A-Za-z]{3,9})[\s,/-]+(\d{4})$/);
  if (monthNameMatch) {
    let monthToken = monthNameMatch[1].toLowerCase(),
      monthIndex = MONTH_NAMES.findIndex(monthName => {
        let lowerMonthName = monthName.toLowerCase();
        return lowerMonthName === monthToken || 3 === monthToken.length && lowerMonthName.slice(0, 3) === monthToken
      });
    if (monthIndex >= 0) return { month: MONTH_NAMES[monthIndex], year: monthNameMatch[2], valid: true }
  }
  return { month: "", year: "", valid: false }
}
function parseYear(value) {
  let text = normalizeText(value);
  if (!text) return { year: "", valid: false };
  if (/^\d{4}$/.test(text)) return { year: text, valid: true };
  let parsedDate = parseMonthYear(text);
  return { year: parsedDate.year, valid: parsedDate.valid }
}
function getRecordDate(record, boundary) {
  let boundaryLabel = "start" === boundary ? "Start" : "End",
    rawDate = pickFirstValue(record, [
        boundaryLabel,
        `${boundaryLabel} Date`,
        `${boundary}Date`,
        `${boundary}_date`,
        "end" === boundary ? "Completion Date" : "",
        "end" === boundary ? "completionDate" : "",
        "end" === boundary ? "completion_date" : ""
      ])
      ?? pickFromDates(record, [
        `${boundary}Date`,
        `${boundary}_date`,
        "end" === boundary ? "completionDate" : "",
        "end" === boundary ? "completion_date" : ""
      ]);
  if (normalizeText(rawDate)) return parseMonthYear(rawDate);
  let rawMonth = pickFirstValue(
      record,
      [`${boundaryLabel} Month`,`${boundaryLabel} Date - Month`,`${boundary}Month`]
    ),
    rawYear = pickFirstValue(
      record,
      [`${boundaryLabel} Year`,`${boundaryLabel} Date - Year`,`${boundary}Year`]
    );
  return normalizeText(rawMonth) || normalizeText(rawYear)
    ? parseMonthYear(`${normalizeText(rawMonth)} ${normalizeText(rawYear)}`)
    : { month: "", year: "", valid: false }
}
function hasRecordDate(record, boundary) {
  let boundaryLabel = "start" === boundary ? "Start" : "End";
  return !!normalizeText(pickFirstValue(record, [
      boundaryLabel,
      `${boundaryLabel} Date`,
      `${boundary}Date`,
      `${boundary}_date`,
      `${boundaryLabel} Month`,
      `${boundaryLabel} Year`,
      `${boundaryLabel} Date - Month`,
      `${boundaryLabel} Date - Year`,
      `${boundary}Month`,
      `${boundary}Year`,
      "end" === boundary ? "Completion Date" : "",
      "end" === boundary ? "completionDate" : "",
      "end" === boundary ? "completion_date" : ""
    ])
    ?? pickFromDates(record, [
      `${boundary}Date`,
      `${boundary}_date`,
      "end" === boundary ? "completionDate" : "",
      "end" === boundary ? "completion_date" : ""
    ]))
}
function normalizeCareerHubExperienceRecords(records = []) {
  return records.map(record => {
    let startDate = getRecordDate(record, "start"),
      isCurrent = isTruthyFlag(pickFirstValue(record, [
          "isCurrent", "is_current", "Current Job", "Current Employer", "Currently in this role",
          "This is your current job"
        ])
        ?? pickFromDates(record, ["isCurrent", "is_current"])),
      endDate = isCurrent ? { month: "", year: "", valid: true } : getRecordDate(record, "end"),
      isEndDateValid = isCurrent || !hasRecordDate(record, "end") || endDate.valid,
      isDateRangeValid = isCurrent
        || !endDate.month
        || !endDate.year
        || 12 * Number(startDate.year) + MONTH_NAMES.indexOf(startDate.month) <= 12 * Number(endDate.year) + MONTH_NAMES.indexOf(endDate.month);
    return {
      kind: "experience",
      role: normalizeText(pickFirstValue(
        record,
        ["role", "Role", "title", "Title", "Job Title", "Position", "jobTitle", "job_title"]
      )),
      organization: normalizeText(pickFirstValue(record, [
        "organization", "Organization", "company", "Company", "companyName", "Company Name", "Employer",
        "Employer Name", "Employer name", "employer"
      ])),
      location: normalizeText(pickFirstValue(record, ["location", "Location"])),
      startMonth: startDate.month,
      startYear: startDate.year,
      endMonth: endDate.month,
      endYear: endDate.year,
      isCurrent: isCurrent,
      description: normalizeText(pickFirstValue(record, ["description", "Description", "jobDescription", "Job Description"])),
      valid: !!startDate.valid
        && isEndDateValid
        && isDateRangeValid
        && !!normalizeText(pickFirstValue(
          record,
          ["role", "Role", "title", "Title", "Job Title", "Position", "jobTitle", "job_title"]
        ))
        && !!normalizeText(pickFirstValue(record, [
          "organization", "Organization", "company", "Company", "companyName", "Company Name", "Employer",
          "Employer Name", "Employer name", "employer"
        ]))
    }
  })
}
function normalizeCareerHubEducationRecords(records = []) {
  return records.map(record => {
    let rawStartDate = pickFirstValue(record, ["Start", "Start Date", "startDate", "start_date"])
        ?? pickFromDates(record, ["startDate", "start_date"]),
      rawEndDate = pickFirstValue(record, [
          "End", "End Date", "endDate", "end_date", "Completion Date", "Graduation Date", "completionDate",
          "completion_date"
        ])
        ?? pickFromDates(record, ["endDate", "end_date", "completionDate", "completion_date"]),
      startYear = parseYear(rawStartDate),
      endYear = normalizeText(rawEndDate) ? parseYear(rawEndDate) : { year: "", valid: true },
      school = normalizeText(pickFirstValue(record, [
        "school", "School", "School Name", "School or University", "University", "Institution", "College",
        "organization"
      ]));
    return {
      kind: "education",
      school: school,
      degree: normalizeText(pickFirstValue(record, ["degree", "Degree", "Degree Type", "accreditation", "Accreditation"])),
      major: normalizeText(pickFirstValue(
        record,
        ["major", "Major", "rawMajor", "Field of Study", "discipline", "Discipline", "Study"]
      )),
      startYear: startYear.year,
      endYear: endYear.year,
      description: normalizeText(pickFirstValue(record, ["description", "Description", "activities"])),
      valid: !!school && startYear.valid && endYear.valid && (!endYear.year || Number(startYear.year) <= Number(endYear.year))
    }
  })
}
function normalizeComparable(text) {
  return text
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/\bjanuary\b|\bjan\b/g, "01")
    .replace(
      /\bfebruary\b|\bfeb\b/g,
      "02"
    )
    .replace(
      /\bmarch\b|\bmar\b/g,
      "03"
    )
    .replace(
      /\bapril\b|\bapr\b/g,
      "04"
    )
    .replace(
      /\bmay\b/g,
      "05"
    )
    .replace(
      /\bjune\b|\bjun\b/g,
      "06"
    )
    .replace(
      /\bjuly\b|\bjul\b/g,
      "07"
    )
    .replace(
      /\baugust\b|\baug\b/g,
      "08"
    )
    .replace(
      /\bseptember\b|\bsep\b|\bsept\b/g,
      "09"
    )
    .replace(
      /\boctober\b|\boct\b/g,
      "10"
    )
    .replace(
      /\bnovember\b|\bnov\b/g,
      "11"
    )
    .replace(
      /\bdecember\b|\bdec\b/g,
      "12"
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function getOptionText(option) {
  return normalizeText(option.getAttribute?.("title") || option.text || option.textContent)
}
function setControlValue(control, value) {
  control.value = value,
    control.dispatchEvent
      && "undefined" != typeof Event
      && (control.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
        control.dispatchEvent(new Event("change", { bubbles: true, composed: true })))
}
function restoreControl(getControl, fallbackControl, originalValue, originalMarker) {
  try {
    let control = getControl() ?? fallbackControl;
    control.value !== originalValue && setControlValue(control, originalValue),
      null === originalMarker
        ? control.removeAttribute?.(COMMITTED_VALUE_ATTRIBUTE)
        : control.setAttribute?.(COMMITTED_VALUE_ATTRIBUTE, originalMarker),
      control.dispatchEvent
        && "undefined" != typeof KeyboardEvent
        && control.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, composed: true })),
      control.blur?.()
  } catch {
    try {
      fallbackControl.blur?.()
    } catch {}
  }
}
async function commitCareerHubExactOption(getControl, targetValue, options = {}) {
  (0, _cancellation.checkpoint)();
  let pauseFn = options.pause ?? pause,
    isValid = options.isValid ?? (() => true),
    initialControl = getControl(),
    originalValue = initialControl?.value ?? "";
  if (!initialControl || !normalizeComparable(targetValue) || !isValid()) return false;
  let originalMarker = initialControl.getAttribute?.(COMMITTED_VALUE_ATTRIBUTE) ?? null,
    listenedControl = null,
    handleValueChange = null;
  try {
    initialControl.focus?.(),
      setControlValue(initialControl, targetValue);
    let control = initialControl, matchingOptions = [];
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
      if (!isValid()) return false;
      if (matchingOptions = (control = getControl() ?? control).options.filter(option => normalizeComparable(getOptionText(option)) === normalizeComparable(targetValue)),
        1 === matchingOptions.length) break;
      await pauseWithCheckpoint(pauseFn)
    }
    if (1 !== matchingOptions.length || !isValid()) {
      let resetControl = getControl() ?? control, stableResetCount = 0;
      for (let resetAttempt = 0; resetAttempt < MAX_POLL_ATTEMPTS && isValid(); resetAttempt += 1) {
        resetControl.value !== originalValue && setControlValue(resetControl, originalValue),
          await pauseWithCheckpoint(pauseFn);
        let refreshedControl = getControl() ?? resetControl;
        if (stableResetCount = refreshedControl === resetControl && refreshedControl.value === originalValue ? stableResetCount + 1 : 0,
          resetControl = refreshedControl,
          stableResetCount >= 2) break
      }
      return false
    }
    let wasSelectedBefore = matchingOptions[0].getAttribute?.("aria-selected") === "true"
        || matchingOptions[0].getAttribute?.("data-selected") === "true",
      hasValueChanged = false;
    handleValueChange = () => {
      hasValueChanged = true
    },
      listenedControl = control,
      control.addEventListener?.("input", handleValueChange),
      control.addEventListener?.("change", handleValueChange),
      (0, _cancellation.checkpoint)(),
      matchingOptions[0].dispatchEvent
        && "undefined" != typeof MouseEvent
        && (matchingOptions[0].dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true })),
          matchingOptions[0].dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true }))),
      (0, _cancellation.checkpoint)(),
      matchingOptions[0].click();
    for (let confirmAttempt = 0; confirmAttempt < MAX_POLL_ATTEMPTS; confirmAttempt += 1) {
      if (!isValid()) return false;
      control = getControl() ?? control;
      let isSelectedNow = matchingOptions[0].getAttribute?.("aria-selected") === "true"
        || matchingOptions[0].getAttribute?.("data-selected") === "true";
      if ((hasValueChanged || !wasSelectedBefore && isSelectedNow)
        && normalizeComparable(control.value) === normalizeComparable(targetValue)
        && 0 === control.options.filter(remainingOption => normalizeComparable(getOptionText(remainingOption)) === normalizeComparable(targetValue)).length)
        return control.blur?.(), true;
      await pauseWithCheckpoint(pauseFn)
    }
    let revertControl = getControl() ?? control, stableRevertCount = 0;
    for (let revertAttempt = 0; revertAttempt < MAX_POLL_ATTEMPTS && isValid(); revertAttempt += 1) {
      revertControl.value !== originalValue && setControlValue(revertControl, originalValue),
        await pauseWithCheckpoint(pauseFn);
      let refreshedRevertControl = getControl() ?? revertControl;
      if (stableRevertCount = refreshedRevertControl === revertControl && refreshedRevertControl.value === originalValue ? stableRevertCount + 1 : 0,
        revertControl = refreshedRevertControl,
        stableRevertCount >= 2) break
    }
    return false
  } catch (error) {
    throw (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError)
      && restoreControl(getControl, initialControl, originalValue, originalMarker),
      error
  } finally {
    listenedControl
      && handleValueChange
      && (listenedControl.removeEventListener?.("input", handleValueChange),
        listenedControl.removeEventListener?.("change", handleValueChange))
  }
}
function readDetailEntries(detailsElement) {
  let entries = [];
  for (let child of Array.from(detailsElement.children)) {
    let ariaLabel = normalizeText(child.getAttribute("aria-label")),
      labelElement = child.querySelector('label, dt, .label, [class*="label"]'),
      valueElement = child.querySelector('dd, .value, [class*="value"]'),
      label = ariaLabel || normalizeText(labelElement?.textContent),
      value = normalizeText(valueElement?.textContent);
    !value && ariaLabel && (value = normalizeText(child.textContent)),
      !label && labelElement && (label = normalizeText(labelElement.textContent));
    let labelValueMatch = label.match(/^([^:]+):\s*(.+)$/);
    labelValueMatch
      && (!value || normalizeComparable(value) === normalizeComparable(label))
      && (label = normalizeText(labelValueMatch[1]),
        value = normalizeText(labelValueMatch[2])),
      label && value && entries.push({ label: label, value: value })
  }
  return entries
}
function findDetailValue(entries, patterns) {
  let matches = entries.filter(({ label: label }) => patterns.some(pattern => pattern.test(normalizeLabel(label))));
  return 1 === matches.length ? matches[0].value : ""
}
function normalizeLabel(label) {
  return label
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function toMonthName(value) {
  if (!value) return "";
  let monthName = MONTH_NAMES.find(month => normalizeComparable(month) === normalizeComparable(value));
  return monthName || parseMonthYear(value).month
}
function toYear(value) {
  return value ? parseYear(value).year : ""
}
function buildExperienceSnapshotFields(role, entries) {
  let startDate = findDetailValue(entries, [/^start date$/]),
    endDate = findDetailValue(entries, [/^end date$/, /^end date or expected$/]),
    currentFlag = findDetailValue(entries, [/^currently in this role$/, /^current role$/, /^current$/]);
  return {
    role: role,
    organization: findDetailValue(entries, [/^company$/, /^organization$/, /^employer$/, /^work$/]),
    location: findDetailValue(entries, [/^location$/]),
    startMonth: toMonthName(findDetailValue(entries, [/^start date month$/, /^start month$/]) || startDate),
    startYear: toYear(findDetailValue(entries, [/^start date year$/, /^start year$/]) || startDate),
    endMonth: toMonthName(findDetailValue(entries, [/^end date month$/, /^end month$/]) || endDate),
    endYear: toYear(findDetailValue(entries, [/^end date year$/, /^end date or expected year$/, /^end year$/]) || endDate),
    isCurrent: isTruthyFlag(currentFlag),
    description: findDetailValue(entries, [/^description$/])
  }
}
function buildEducationSnapshotFields(school, entries) {
  return {
    school: school,
    degree: findDetailValue(entries, [/^degree$/]),
    major: findDetailValue(entries, [/^major$/, /^field of study$/, /^discipline$/]),
    startYear: toYear(findDetailValue(entries, [/^start date year$/, /^start year$/, /^start date$/])),
    endYear: toYear(findDetailValue(
      entries,
      [/^end date year$/, /^end date or expected year$/, /^end year$/, /^end date$/]
    )),
    description: findDetailValue(entries, [/^description$/])
  }
}
function getCareerHubRecordSnapshots(kind, root = document) {
  if ((0, _steps.getCareerHubActiveStep)(root) !== kind) return [];
  let snapshots = [];
  for (let fieldContainer of Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR))) {
    if (!isVisible(fieldContainer)) continue;
    let card = fieldContainer.querySelector(".info-card.infoCard-3PHA5")
      ?? fieldContainer.querySelector(".info-card-container")
      ?? fieldContainer.querySelector(".info-card");
    if (!isVisible(card)) continue;
    let editButtons = "function" == typeof card.querySelectorAll ? Array.from(card.querySelectorAll('button[aria-label^="Edit "]')) : [],
      visibleEditButtons = editButtons.filter(isVisible),
      identities = Array.from(new Set(visibleEditButtons
        .map(button => button.getAttribute("aria-label") ?? "")
        .filter(ariaLabel => ariaLabel.startsWith("Edit "))
        .map(editLabel => normalizeText(editLabel.slice(5)))
        .filter(Boolean)));
    if (1 !== identities.length) continue;
    let identity = identities[0];
    if (!identity) continue;
    let detailsElement = card.querySelector(".details");
    if (!isVisible(detailsElement)) continue;
    let fields = "experience" === kind
      ? buildExperienceSnapshotFields(identity, readDetailEntries(detailsElement))
      : buildEducationSnapshotFields(identity, readDetailEntries(detailsElement));
    snapshots.push({
      kind: kind,
      identity: identity,
      organization: "education" === kind ? identity : fields.organization,
      fields: fields,
      card: card
    })
  }
  return snapshots
}
function getRecordIdentity(record) {
  return "experience" === record.kind ? record.role : record.school
}
function getRecordOrganization(record) {
  return "experience" === record.kind ? record.organization : record.school
}
function isSameRecordIdentity(snapshot, record) {
  return normalizeComparable(snapshot.identity) === normalizeComparable(getRecordIdentity(record))
    && normalizeComparable(snapshot.organization) === normalizeComparable(getRecordOrganization(record))
}
function matchesField(actual, expected) {
  return !expected || normalizeComparable(normalizeText(actual)) === normalizeComparable(expected)
}
function snapshotMatchesRecord(snapshot, record) {
  if (!isSameRecordIdentity(snapshot, record)) return false;
  if ("experience" === record.kind) {
    if ("experience" !== snapshot.kind) return false;
    let experienceFields = snapshot.fields;
    return matchesField(experienceFields.role, record.role)
      && matchesField(experienceFields.organization, record.organization)
      && matchesField(experienceFields.location, record.location)
      && matchesField(experienceFields.startMonth, record.startMonth)
      && matchesField(experienceFields.startYear, record.startYear)
      && experienceFields.isCurrent === record.isCurrent
      && matchesField(experienceFields.description, record.description)
      && (record.isCurrent
        || matchesField(experienceFields.endMonth, record.endMonth) && matchesField(experienceFields.endYear, record.endYear))
  }
  if ("education" !== snapshot.kind) return false;
  let educationFields = snapshot.fields;
  return matchesField(educationFields.school, record.school)
    && matchesField(educationFields.degree, record.degree)
    && matchesField(educationFields.major, record.major)
    && matchesField(educationFields.startYear, record.startYear)
    && matchesField(educationFields.endYear, record.endYear)
    && matchesField(educationFields.description, record.description)
}
function isOnStep(runtime, step) {
  return runtime.getStep() === step
}
async function runWithCheckpoint(action) {
  (0, _cancellation.checkpoint)();
  let result = await action();
  return (0, _cancellation.checkpoint)(), result
}
async function fillExperienceRecord(runtime, record, step) {
  let requiredFields = [
    ["role", record.role],
    ["organization", record.organization],
    ["startMonth", record.startMonth],
    ["startYear", record.startYear]
  ];
  for (let[fieldName, fieldValue]of requiredFields) {
    if (!isOnStep(runtime, step)) return false;
    let isFilled = await runWithCheckpoint(() => runtime.fillExact(fieldName, fieldValue));
    if (!isFilled || !isOnStep(runtime, step)) return false
  }
  if (record.location
    && isOnStep(runtime, step)
    && await runWithCheckpoint(() => runtime.fillExact("location", record.location)),
    record.description
      && isOnStep(runtime, step)
      && await runWithCheckpoint(() => runtime.fillText("description", record.description)),
    !isOnStep(runtime, step)
      || !await runWithCheckpoint(() => runtime.setCheckbox("isCurrent", record.isCurrent))
      || !isOnStep(runtime, step))
    return false;
  if (!record.isCurrent) {
    if (record.endMonth && await runWithCheckpoint(() => runtime.fillExact("endMonth", record.endMonth)),
      !isOnStep(runtime, step)) return false;
    record.endYear && await runWithCheckpoint(() => runtime.fillExact("endYear", record.endYear))
  }
  return isOnStep(runtime, step)
}
async function fillEducationRecord(runtime, record, step) {
  return !!(await runWithCheckpoint(() => runtime.fillExact("school", record.school))
      && isOnStep(runtime, step)
      && await runWithCheckpoint(() => runtime.fillExact("startYear", record.startYear))
      && isOnStep(runtime, step))
    && (record.degree && await runWithCheckpoint(() => runtime.fillExact("degree", record.degree)),
      !!isOnStep(runtime, step)
        && (record.major && await runWithCheckpoint(() => runtime.fillExact("major", record.major)),
          !!isOnStep(runtime, step)
            && (record.endYear && await runWithCheckpoint(() => runtime.fillExact("endYear", record.endYear)),
              !!isOnStep(runtime, step)
                && (record.description && await runWithCheckpoint(() => runtime.fillText("description", record.description)),
                  isOnStep(runtime, step)))))
}
async function fillCareerHubRecords(kind, rawRecords, options = {}) {
  let root = options.root ?? ("undefined" != typeof document ? document : {}),
    runtime = options.runtime ?? createCareerHubRuntime(root, options.pause),
    step = kind,
    records = "experience" === kind
      ? normalizeCareerHubExperienceRecords(rawRecords)
      : normalizeCareerHubEducationRecords(rawRecords),
    results = [],
    sectionReporter = options.sectionReporter,
    focusRules = [],
    sectionKey = "experience" === kind ? "employment" : "education",
    fieldLabels = {
      role: "Role / Job Title",
      organization: "Company",
      location: "Location",
      school: "School",
      degree: "Degree",
      major: "Major",
      description: "Description",
      startMonth: "Start Month",
      startYear: "Start Year",
      endMonth: "End Month",
      endYear: "End Year",
      isCurrent: "Currently in this role"
    };
  for (let[index, record]of records.entries()) {
    let row = sectionReporter?.ensureRow(index, {
        ...record,
        ..."education" === record.kind ? { School: record.school } : { Company: record.organization }
      }),
      fieldEntries = Object.entries(record)
        .filter(([fieldName, fieldValue]) => fieldLabels[fieldName] && ("boolean" == typeof fieldValue || !!fieldValue)),
      childRules = sectionReporter
        ? fieldEntries.map(([fieldName]) => ({ label: fieldLabels[fieldName], type: _enums.FIELD_TYPE.TEXT }))
        : [],
      updateFocusRules = (isEditing, cardElement) => {
        sectionReporter
          && (focusRules[index] = {
            type: "experience" === kind ? _enums.FIELD_TYPE.EMPLOYMENT : _enums.FIELD_TYPE.EDUCATION,
            label: "experience" === kind ? "Experience" : "Education",
            $input: cardElement,
            children: childRules.map((childRule, childIndex) => ({
              ...childRule,
              $input: isEditing ? runtime.getFieldTarget?.(fieldEntries[childIndex][0]) : undefined
            }))
          },
            (0, _dom.setSectionResultFocusRules)(sectionKey, focusRules))
      },
      finalizeRow = (isCommitted, card) => {
        if (sectionReporter && row) {
          for (let field of row.fields)
            sectionReporter.updateField(
              row,
              field.label,
              field.value,
              "skipped" === field.status ? "skipped" : isCommitted ? "pending" === field.status ? "filled" : field.status : "missed"
            );
          updateFocusRules(false, card), sectionReporter.emit()
        }
      };
    if (sectionReporter && row) {
      for (let[fieldName, fieldValue]of fieldEntries)
        sectionReporter.updateField(row, fieldLabels[fieldName], String(fieldValue), "pending");
      sectionReporter.emit()
    }
    let trackField = async(fieldName, fieldValue, action) => {
        try {
          let isFilled = await action();
          return sectionReporter
            && row
            && (sectionReporter.updateField(
              row,
              fieldLabels[fieldName] ?? fieldName,
              String(fieldValue),
              isFilled ? "filled" : "missed"
            ),
              updateFocusRules(true),
              sectionReporter.emit()),
            isFilled
        } catch (error) {
          throw sectionReporter
            && row
            && (sectionReporter.updateField(
              row,
              fieldLabels[fieldName] ?? fieldName,
              String(fieldValue),
              error instanceof _cancellation.SkippedError ? "skipped" : "missed"
            ),
              sectionReporter.emit()),
            error
        }
      },
      reportingRuntime = sectionReporter
        ? {
          ...runtime,
          getStep: () => runtime.getStep(),
          fillText: (fieldName, text) => trackField(fieldName, text, () => runtime.fillText(fieldName, text)),
          fillExact: (fieldName, value) => trackField(fieldName, value, () => runtime.fillExact(fieldName, value)),
          setCheckbox: (fieldName, checked) => trackField(fieldName, checked, () => runtime.setCheckbox(fieldName, checked))
        }
        : runtime;
    if (!record.valid) {
      results.push({ committed: false, mode: "invalid" }),
        finalizeRow(false);
      continue
    }
    if (runtime.getStep() !== step) {
      results.push({ committed: false, mode: "aborted" }),
        finalizeRow(false);
      continue
    }
    let snapshots = runtime.getSnapshots(kind),
      matchingSnapshot = snapshots.find(snapshot => snapshotMatchesRecord(snapshot, record));
    if (matchingSnapshot) {
      results.push({ committed: true, mode: "existing" }),
        finalizeRow(true, matchingSnapshot.card);
      continue
    }
    let identityMatches = snapshots.filter(snapshot => isSameRecordIdentity(snapshot, record)),
      mode = 1 === identityMatches.length ? "edit" : "add",
      existingSnapshot = 1 === identityMatches.length ? identityMatches[0] : undefined,
      hasBegun = false,
      hasStartedBegin = false,
      resultCountBefore = results.length;
    try {
      if (!(hasBegun = await runWithCheckpoint(() => (hasStartedBegin = true,
        runtime.begin(record, mode, existingSnapshot))))) {
        results.push({ committed: false, mode: mode });
        continue
      }
      if (updateFocusRules(true), runtime.getStep() !== step) {
        results.push({ committed: false, mode: "aborted" });
        continue
      }
      let isRecordFilled = "experience" === record.kind
        ? await fillExperienceRecord(reportingRuntime, record, step)
        : await fillEducationRecord(reportingRuntime, record, step);
      if (!isRecordFilled || runtime.getStep() !== step) {
        results.push({ committed: false, mode: runtime.getStep() === step ? mode : "aborted" });
        continue
      }
      results.push({ committed: await runWithCheckpoint(() => runtime.save(record)), mode: mode })
    } catch (error) {
      if (hasStartedBegin && (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError))
        try {
          await runtime.cleanupInterruptedRun?.(record, mode, existingSnapshot)
        } catch {}
      throw error
    } finally {
      let isRecordCommitted = results.length > resultCountBefore && results[results.length - 1].committed,
        committedCard = sectionReporter && isRecordCommitted
          ? runtime.getSnapshots(kind).find(snapshot => snapshotMatchesRecord(snapshot, record))?.card
          : undefined;
      finalizeRow(isRecordCommitted, committedCard)
    }
  }
  return results
}
function isVisible(element) {
  return !!(element?.isConnected
    && !element.hidden
    && "true" !== element.getAttribute("aria-hidden")
    && (!element.getClientRects || element.getClientRects().length > 0))
}
function getControlLabel(control, root) {
  let ariaLabel = normalizeText(control.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;
  let controlId = control.getAttribute("id");
  if (controlId) {
    for (let label of Array.from(root.querySelectorAll("label")))
      if (label.getAttribute("for") === controlId) return normalizeText(label.textContent)
  }
  return normalizeText(control.closest("label")?.textContent)
}
function findButtonByLabel(root, label) {
  let buttons = Array
    .from(root.querySelectorAll("button"))
    .filter(isVisible)
    .filter(button => {
      let buttonLabel = normalizeText(button.getAttribute("aria-label")) || normalizeText(button.textContent);
      return normalizeComparable(buttonLabel) === normalizeComparable(label)
    });
  return 1 === buttons.length ? buttons[0] : null
}
function hasCardWithMultipleEditButtons(root) {
  return Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR))
    .some(fieldContainer => {
      if (!isVisible(fieldContainer)) return false;
      let card = fieldContainer.querySelector(".info-card.infoCard-3PHA5")
        ?? fieldContainer.querySelector(".info-card-container")
        ?? fieldContainer.querySelector(".info-card");
      return !!isVisible(card) && Array.from(card.querySelectorAll('button[aria-label^="Edit "]')).filter(isVisible).length > 1
    })
}
function setNativeValue(control, value) {
  let prototype = "undefined" != typeof HTMLInputElement && control instanceof HTMLInputElement
      ? HTMLInputElement.prototype
      : "undefined" != typeof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : null,
    valueSetter = prototype ? Object.getOwnPropertyDescriptor(prototype, "value")?.set : undefined;
  valueSetter ? valueSetter.call(control, value) : control.value = value
}
function setInputValue(control, value) {
  setNativeValue(control, value),
    control.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    control.dispatchEvent(new Event("change", { bubbles: true, composed: true }))
}
function findElementById(root, id) {
  return Array.from(root.querySelectorAll("[id]")).find(element => element.getAttribute("id") === id) ?? null
}
function createCareerHubRuntime(root, pauseFn = pause) {
  let editedSnapshot,
    activeKind = null,
    anchorControlId = null,
    activeEditor = null,
    didOpenBlankEditor = false,
    beginState = null,
    originalControlStates = new Map,
    isOnActiveStep = () => !!activeKind && (0, _steps.getCareerHubActiveStep)(root) === activeKind,
    getEditor = () => {
      if (!isOnActiveStep() || !anchorControlId) return null;
      let editors = Array
        .from(root.querySelectorAll(`#${anchorControlId}`))
        .filter(isVisible)
        .map(anchor => anchor.closest('form, [role="dialog"], .fieldContainer-3aJo0') ?? anchor.parentElement)
        .filter(container => isVisible(container));
      return 1 === editors.length ? editors[0] : null
    },
    getFieldControl = fieldName => {
      let editor = getEditor();
      if (!editor) return null;
      let controlIds = {
        role: "title",
        organization: "work",
        location: "location",
        school: "school",
        degree: "degree",
        major: "major"
      };
      if (controlIds[fieldName]) {
        let control = editor.querySelector(`#${controlIds[fieldName]}`);
        return isVisible(control) ? control : null
      }
      let comboboxLabels = {
          startMonth: ["Start date, Month"],
          startYear: ["Start date, Year"],
          endMonth: ["End date, Month"],
          endYear: ["End date, Year", "End date (or expected), Year"]
        },
        expectedLabels = comboboxLabels[fieldName] ?? [],
        comboboxes = Array
          .from(editor.querySelectorAll('input[role="combobox"]'))
          .filter(isVisible)
          .filter(combobox => expectedLabels.some(expectedLabel => normalizeComparable(getControlLabel(combobox, editor)) === normalizeComparable(expectedLabel)));
      return 1 === comboboxes.length ? comboboxes[0] : null
    },
    getExactOptionControl = fieldName => {
      let input = getFieldControl(fieldName);
      if (!input) return null;
      let listboxIds = {
          role: "search-results-title",
          organization: "search-results-work",
          location: "search-results-location",
          school: "search-results-school"
        },
        listboxId = normalizeText(input.getAttribute("aria-controls"));
      if (!listboxId || /\s/.test(listboxId) || listboxIds[fieldName] && listboxId !== listboxIds[fieldName]) return null;
      let listbox = findElementById(root, listboxId),
        options = isVisible(listbox) ? Array.from(listbox.querySelectorAll('[role="option"]')) : [];
      return {
        get value() {
          return input.value
        },
        set value(value) {
          setNativeValue(input, value)
        },
        options: options,
        getAttribute: name => input.getAttribute(name),
        setAttribute: (name, value) => input.setAttribute(name, value),
        removeAttribute: name => input.removeAttribute(name),
        focus: () => input.focus(),
        blur: () => input.blur(),
        dispatchEvent: event => input.dispatchEvent(event),
        addEventListener: (type, listener) => input.addEventListener(type, listener),
        removeEventListener: (type, listener) => input.removeEventListener(type, listener)
      }
    },
    rememberOriginalState = (fieldName, control) => {
      !control
        || originalControlStates.has(fieldName)
        || originalControlStates.set(fieldName, {
          control: control,
          value: control.value,
          checked: "undefined" != typeof HTMLInputElement && control instanceof HTMLInputElement && "checkbox" === control.type
            ? control.checked
            : undefined,
          marker: control.getAttribute(COMMITTED_VALUE_ATTRIBUTE)
        })
    },
    isEditorEmpty = editor => Array.from(editor.querySelectorAll("input, textarea"))
      .every(control => control instanceof HTMLInputElement && "checkbox" === control.type ? !control.checked : !control.value),
    dismissControl = control => {
      "undefined" != typeof KeyboardEvent
        && control.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, composed: true })),
        control.blur()
    };
  return {
    getStep: () => (0, _steps.getCareerHubActiveStep)(root),
    getSnapshots: kind => getCareerHubRecordSnapshots(kind, root),
    getFieldTarget(fieldName) {
      if ("description" === fieldName) return getEditor()?.querySelector("#description") ?? null;
      if ("isCurrent" === fieldName) {
        let checkboxes = Array
          .from(getEditor()?.querySelectorAll('input[type="checkbox"]') ?? [])
          .filter(isVisible)
          .filter(checkbox => "isCurrent" === checkbox.value
            || normalizeComparable(getControlLabel(checkbox, getEditor())) === normalizeComparable("Currently in this role"));
        return 1 === checkboxes.length ? checkboxes[0] : null
      }
      return getFieldControl(fieldName)
    },
    async begin(record, mode, snapshot) {
      if (activeKind = record.kind,
        anchorControlId = "experience" === record.kind ? "title" : "school",
        editedSnapshot = snapshot,
        activeEditor = null,
        didOpenBlankEditor = false,
        beginState = null,
        originalControlStates.clear(),
        !isOnActiveStep() || "add" === mode && hasCardWithMultipleEditButtons(root))
        return false;
      let editorBefore = getEditor(),
        triggerButton = "edit" === mode && snapshot?.card
          ? findButtonByLabel(snapshot.card,`Edit ${getRecordIdentity(record)}`)
          : findButtonByLabel(root, "experience" === record.kind ? "Add experience" : "Add Education");
      if (!triggerButton) return false;
      beginState = { mode: mode, editorBefore: editorBefore },
        triggerButton.click();
      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS && isOnActiveStep(); attempt += 1) {
        let editor = getEditor();
        if (editor) return activeEditor = editor,
          didOpenBlankEditor = "add" === mode && editor !== editorBefore && isEditorEmpty(editor),
          true;
        await pauseWithCheckpoint(pauseFn)
      }
      return false
    },
    async fillText(fieldName, text) {
      let editor = getEditor();
      if (!editor || !isOnActiveStep()) return false;
      let descriptionField = "description" === fieldName ? editor.querySelector("#description") : null;
      if (!isVisible(descriptionField)) return false;
      rememberOriginalState(fieldName, descriptionField),
        setInputValue(descriptionField, text);
      let currentDescriptionField = getEditor()?.querySelector("#description");
      return !!currentDescriptionField && isOnActiveStep() && currentDescriptionField.value === text
    },
    fillExact: async(fieldName, value) => (rememberOriginalState(fieldName, getFieldControl(fieldName)),
      commitCareerHubExactOption(
        () => getExactOptionControl(fieldName),
        value,
        { pause: pauseFn, isValid: isOnActiveStep }
      )),
    async setCheckbox(fieldName, checked) {
      if ("isCurrent" !== fieldName) return false;
      let editor = getEditor();
      if (!editor || !isOnActiveStep()) return false;
      let checkboxes = Array
        .from(editor.querySelectorAll('input[type="checkbox"]'))
        .filter(isVisible)
        .filter(checkbox => "isCurrent" === checkbox.value
          || normalizeComparable(getControlLabel(checkbox, editor)) === normalizeComparable("Currently in this role"));
      if (1 !== checkboxes.length) return false;
      rememberOriginalState(fieldName, checkboxes[0]),
        checkboxes[0].checked !== checked && checkboxes[0].click();
      let currentEditor = getEditor(),
        currentCheckboxes = currentEditor
          ? Array.from(currentEditor.querySelectorAll('input[type="checkbox"]'))
            .filter(currentCheckbox => "isCurrent" === currentCheckbox.value
              || normalizeComparable(getControlLabel(currentCheckbox, currentEditor)) === normalizeComparable("Currently in this role"))
          : [];
      return 1 === currentCheckboxes.length && currentCheckboxes[0].checked === checked && isOnActiveStep()
    },
    async save(record) {
      let editor = getEditor();
      if (!editor || !isOnActiveStep()) return false;
      let identity = getRecordIdentity(record),
        saveLabels = "education" === record.kind ? ["Save School"] : editedSnapshot ? [`Save ${identity}`] : ["Save Role / Job Title"],
        saveButtons = saveLabels.map(label => findButtonByLabel(editor, label)).filter(button => !!button),
        uniqueSaveButtons = Array.from(new Set(saveButtons));
      if (1 !== uniqueSaveButtons.length) return false;
      uniqueSaveButtons[0].click();
      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS && isOnActiveStep(); attempt += 1) {
        let isEditorClosed = !getEditor(),
          hasMatchingSnapshot = getCareerHubRecordSnapshots(record.kind, root).some(snapshot => snapshotMatchesRecord(snapshot, record));
        if (isEditorClosed && hasMatchingSnapshot) return true;
        await pauseWithCheckpoint(pauseFn)
      }
      return false
    },
    cleanupInterruptedRun(record, mode) {
      let editor = activeEditor?.isConnected ? activeEditor : getEditor();
      for (let[fieldName, originalState]of originalControlStates)
        try {
          let currentControl = "description" === fieldName
              ? editor?.querySelector("#description")
              : "isCurrent" === fieldName
                ? editor?.querySelector('input[type="checkbox"][value="isCurrent"]')
                : getFieldControl(fieldName),
            control = isVisible(currentControl ?? null) ? currentControl : originalState.control;
          undefined !== originalState.checked && control instanceof HTMLInputElement
            ? control.checked !== originalState.checked && control.click()
            : control.value !== originalState.value && setInputValue(control, originalState.value),
            null === originalState.marker
              ? control.removeAttribute(COMMITTED_VALUE_ATTRIBUTE)
              : control.setAttribute(COMMITTED_VALUE_ATTRIBUTE, originalState.marker),
            dismissControl(control)
        } catch {}
      let isBlankAddedEditor = !!("add" === mode && beginState?.mode === "add" && editor && editor !== beginState.editorBefore && isEditorEmpty(editor));
      if ("add" === mode && editor && (didOpenBlankEditor || isBlankAddedEditor)) {
        let deleteButton = findButtonByLabel(
          editor,
          "experience" === record.kind ? "Delete Role / Job Title" : "Delete School"
        );
        deleteButton?.click()
      }
    }
  }
}
