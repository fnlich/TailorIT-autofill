var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getOracleEmploymentDraft() {
  if ("undefined" == typeof document || "function" != typeof document.querySelectorAll) return null;
  let isVisible = element => element.isConnected && element.checkVisibility?.() !== false,
    visibleForms = Array.from(document.querySelectorAll(".profile-item-content--form"))
      .filter(form => isVisible(form) && form.querySelector("input,textarea,select"));
  if (1 !== visibleForms.length) return null;
  let draftForm = visibleForms[0],
    region = draftForm.closest('[role="region"]'),
    flowBlock = draftForm.closest("apply-flow-block"),
    blockHeading = flowBlock?.contains(region)
      ? flowBlock.querySelector(".apply-flow-block__header h2,.apply-flow-block__header h3")?.textContent?.trim()
      : "";
  return !region
    || !/^(experience|employment|work\s+history)(?: required| \(optional\))?$/i.test(blockHeading || region.getAttribute("aria-label")?.trim() || "")
    || !draftForm.querySelector('[name="employerName"]')
    || !draftForm.querySelector('[name="jobTitle"]')
    || Array.from(region.querySelectorAll(".apply-flow-profile-item-tile,.beautiful-timeline-item"))
      .some(tile => isVisible(tile)
        && !tile.contains(draftForm)
        && (!draftForm.closest(".standard-apply-flow-profile-item")
          || tile.closest(".standard-apply-flow-profile-item") !== draftForm.closest(".standard-apply-flow-profile-item")))
    ? null
    : draftForm
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getOracleEmploymentDraft", () => getOracleEmploymentDraft),
  parcelHelpers.export(
    exports,
    "planOracleMissingEmploymentStart",
    () => planOracleMissingEmploymentStart
  ),
  parcelHelpers.export(
    exports,
    "getOracleSoleEmploymentEditButton",
    () => getOracleSoleEmploymentEditButton
  ),
  parcelHelpers.export(
    exports,
    "matchesOracleEmploymentDraft",
    () => matchesOracleEmploymentDraft
  ),
  parcelHelpers.export(exports, "planOracleEmploymentResume", () => planOracleEmploymentResume);
let normalizeText = value => (Array.isArray(value) ? value.join(" ") : String(value ?? "")).trim().toLowerCase().replace(
    /\s+/g,
    " "
  ),
  MONTH_NAMES = [
    "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
    "november", "december"
  ];
function planOracleMissingEmploymentStart(employmentEntries, formState) {
  if (!formState?.ready || 1 !== formState.rows.length || 1 !== employmentEntries.length) return null;
  let row = formState.rows[0],
    startDate = employmentEntries[0]["Start Date"] || employmentEntries[0].Start;
  if (true !== row.missingStartDate
    || row.current
    || row.fields["Start Date"]
    || "string" != typeof startDate
    || !/^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(startDate))
    return null;
  let resumePlan = planOracleEmploymentResume(employmentEntries, {
    ready: true,
    rows: [{ ...row, fields: { ...row.fields, "Start Date": startDate } }]
  });
  return resumePlan.ready ? { index: 0, startDate: startDate } : null
}
function getOracleSoleEmploymentEditButton() {
  let employmentBlocks = Array.from(document.querySelectorAll("apply-flow-block"))
    .filter(block => block.checkVisibility?.() !== false
      && /^(experience|employment|work history)$/i.test(block.querySelector(".apply-flow-block__header h2,.apply-flow-block__header h3")?.textContent?.trim() || ""));
  if (1 !== employmentBlocks.length || document.querySelector(".profile-item-content--form input")) return null;
  let tiles = employmentBlocks[0].querySelectorAll(".apply-flow-profile-item-tile");
  if (1 !== tiles.length || tiles[0].classList.contains("apply-flow-profile-item-tile--invalid"))
    return null;
  let editButtons = tiles[0].querySelectorAll("button.apply-flow-profile-item-tile__edit-item-icon"),
    editButton = editButtons[0];
  return 1 === editButtons.length
    && editButton.isConnected
    && !editButton.disabled
    && "true" !== editButton.getAttribute("aria-disabled")
    && /editProfileItem/.test(editButton.getAttribute("data-bind") || "")
    ? editButton
    : null
}
function matchesOracleEmploymentDraft(draftForm, employmentEntries) {
  if (getOracleEmploymentDraft() !== draftForm || 1 !== employmentEntries.length) return false;
  let entry = employmentEntries[0],
    readFieldValue = selector => {
      let fields = draftForm.querySelectorAll(selector);
      return 1 === fields.length ? normalizeText(fields[0].value) : ""
    },
    matchesText = (actual, expected) => !!actual && actual === normalizeText(expected),
    matchesMonthYear = (fieldName, expectedDate) => {
      let dateMatch = normalizeText(expectedDate).match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
      if (!dateMatch || 1 > +dateMatch[2] || +dateMatch[2] > 12) return false;
      let monthValue = readFieldValue(`[name="${fieldName}"][id^="month-"]`);
      return readFieldValue(`[name="${fieldName}"][id^="year-"]`) === dateMatch[1]
        && (monthValue === MONTH_NAMES[+dateMatch[2] - 1] || /^\d{1,2}$/.test(monthValue) && +monthValue == +dateMatch[2])
    },
    currentValue = entry.isCurrent ?? entry["Current Job"],
    isCurrent = ["true", "yes", "1"].includes(normalizeText(currentValue)),
    currentJobCheckbox = draftForm.querySelector('input[id*="currentJobFlag"]');
  return !!currentJobCheckbox
    && currentJobCheckbox.checked === isCurrent
    && matchesText(readFieldValue('[name="employerName"]'), entry["Employer Name"] || entry.Company)
    && matchesText(readFieldValue('[name="jobTitle"]'), entry["Job Title"] || entry.Title)
    && matchesMonthYear("startDate", entry["Start Date"] || entry.Start)
    && (isCurrent || matchesMonthYear("endDate", entry["End Date"] || entry.End))
}
function planOracleEmploymentResume(employmentEntries, formState) {
  let notReady = () => ({ ready: false, matched: [] });
  if (!formState?.ready || !formState.rows.length) return notReady();
  let normalizeMonth = value => {
      let normalized = normalizeText(value),
        slashMatch = normalized.match(/^(\d{2})\/(\d{4})$/),
        isoCandidate = slashMatch ? `${slashMatch[2]}-${slashMatch[1]}` : normalized,
        isoMatch = isoCandidate.match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
      return isoMatch && +isoMatch[2] >= 1 && 12 >= +isoMatch[2] ? `${isoMatch[1]}-${isoMatch[2]}` : ""
    },
    matched = [],
    getJobTitle = entry => {
      let titles = ["Job Title", "Designation Title", "Position", "Title"].map(key => normalizeText(entry[key]))
        .filter(Boolean);
      return 1 === new Set(titles).size ? titles[0] : ""
    };
  for (let row of formState.rows) {
    let fields = row.fields,
      employer = normalizeText(fields["Employer Name"] || fields.Employer || fields.Company),
      jobTitle = getJobTitle(fields),
      startMonth = normalizeMonth(fields["Start Date"]),
      endMonth = normalizeMonth(fields["End Date"]);
    if (!employer || !jobTitle || !startMonth || !row.current && !endMonth) return notReady();
    let matchingIndexes = employmentEntries.flatMap((entry, index) => {
      let currentValue = entry.isCurrent ?? entry["Current Job"],
        isCurrent = ["yes", "true", "1", "y"].includes(normalizeText(currentValue));
      return null == currentValue || ["yes", "no", "true", "false", "1", "0", "y", "n"].includes(normalizeText(currentValue))
        ? normalizeText(entry["Employer Name"] || entry.Employer || entry.Company) !== employer
          || getJobTitle(entry) !== jobTitle
          || normalizeMonth(entry["Start Date"] || entry.Start) !== startMonth
          || isCurrent !== row.current
          || (row.current
            ? normalizeMonth(entry["End Date"] || entry.End)
            : normalizeMonth(entry["End Date"] || entry.End) !== endMonth)
          ? []
          : [index]
        : []
    });
    if (1 !== matchingIndexes.length || matched.some(matchedEntry => matchedEntry.index === matchingIndexes[0])) return notReady();
    matched.push({ index: matchingIndexes[0], fields: fields })
  }
  return { ready: true, matched: matched }
}
