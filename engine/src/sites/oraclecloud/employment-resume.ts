import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
export function getOracleEmploymentDraft() {
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return null;
  const isVisible = element => element.isConnected && element.checkVisibility?.() !== false;
  const visibleForms = Array.from(document.querySelectorAll(".profile-item-content--form")).filter(form => isVisible(form) && form.querySelector("input,textarea,select"));
  if (visibleForms.length !== 1) return null;
  const draftForm = visibleForms[0];
  const region = draftForm.closest('[role="region"]');
  const flowBlock = draftForm.closest("apply-flow-block");
  const blockHeading = flowBlock?.contains(region) ? flowBlock.querySelector(".apply-flow-block__header h2,.apply-flow-block__header h3")?.textContent?.trim() : "";
  return !region || !/^(experience|employment|work\s+history)(?: required| \(optional\))?$/i.test(blockHeading || region.getAttribute("aria-label")?.trim() || "") || !draftForm.querySelector('[name="employerName"]') || !draftForm.querySelector('[name="jobTitle"]') || Array.from(region.querySelectorAll(".apply-flow-profile-item-tile,.beautiful-timeline-item")).some(tile => isVisible(tile) && !tile.contains(draftForm) && (!draftForm.closest(".standard-apply-flow-profile-item") || tile.closest(".standard-apply-flow-profile-item") !== draftForm.closest(".standard-apply-flow-profile-item"))) ? null : draftForm;
}
const normalizeText = value => (Array.isArray(value) ? value.join(" ") : String(value ?? "")).trim().toLowerCase().replace(/\s+/g, " ");
export function planOracleMissingEmploymentStart(employmentEntries, formState) {
  if (!formState?.ready || formState.rows.length !== 1 || employmentEntries.length !== 1) return null;
  const row = formState.rows[0];
  const startDate = employmentEntries[0]["Start Date"] || employmentEntries[0].Start;
  if (row.missingStartDate !== true || row.current || row.fields["Start Date"] || typeof startDate !== "string" || !/^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(startDate)) return null;
  const resumePlan = planOracleEmploymentResume(employmentEntries, {
    ready: true,
    rows: [{
      ...row,
      fields: {
        ...row.fields,
        "Start Date": startDate
      }
    }]
  });
  return resumePlan.ready ? {
    index: 0,
    startDate
  } : null;
}
export function getOracleSoleEmploymentEditButton() {
  const employmentBlocks = Array.from(document.querySelectorAll("apply-flow-block")).filter(block => block.checkVisibility?.() !== false && /^(experience|employment|work history)$/i.test(block.querySelector(".apply-flow-block__header h2,.apply-flow-block__header h3")?.textContent?.trim() || ""));
  if (employmentBlocks.length !== 1 || document.querySelector(".profile-item-content--form input")) return null;
  const tiles = employmentBlocks[0].querySelectorAll(".apply-flow-profile-item-tile");
  if (tiles.length !== 1 || tiles[0].classList.contains("apply-flow-profile-item-tile--invalid")) return null;
  const editButtons = tiles[0].querySelectorAll<HTMLButtonElement>("button.apply-flow-profile-item-tile__edit-item-icon");
  const editButton = editButtons[0];
  return editButtons.length === 1 && editButton.isConnected && !editButton.disabled && editButton.getAttribute("aria-disabled") !== "true" && /editProfileItem/.test(editButton.getAttribute("data-bind") || "") ? editButton : null;
}
export function matchesOracleEmploymentDraft(draftForm, employmentEntries) {
  if (getOracleEmploymentDraft() !== draftForm || employmentEntries.length !== 1) return false;
  const entry = employmentEntries[0];
  const readFieldValue = selector => {
    const fields = draftForm.querySelectorAll(selector);
    return fields.length === 1 ? normalizeText(fields[0].value) : "";
  };
  const matchesText = (actual, expected) => !!actual && actual === normalizeText(expected);
  const matchesMonthYear = (fieldName, expectedDate) => {
    const dateMatch = normalizeText(expectedDate).match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
    if (!dateMatch || +dateMatch[2] < 1 || +dateMatch[2] > 12) return false;
    const monthValue = readFieldValue(`[name="${fieldName}"][id^="month-"]`);
    return readFieldValue(`[name="${fieldName}"][id^="year-"]`) === dateMatch[1] && (monthValue === LOWERCASE_MONTH_NAMES[+dateMatch[2] - 1] || /^\d{1,2}$/.test(monthValue) && +monthValue == +dateMatch[2]);
  };
  const currentValue = entry.isCurrent ?? entry["Current Job"];
  const isCurrent = ["true", "yes", "1"].includes(normalizeText(currentValue));
  const currentJobCheckbox = draftForm.querySelector('input[id*="currentJobFlag"]');
  return !!currentJobCheckbox && currentJobCheckbox.checked === isCurrent && matchesText(readFieldValue('[name="employerName"]'), entry["Employer Name"] || entry.Company) && matchesText(readFieldValue('[name="jobTitle"]'), entry["Job Title"] || entry.Title) && matchesMonthYear("startDate", entry["Start Date"] || entry.Start) && (isCurrent || matchesMonthYear("endDate", entry["End Date"] || entry.End));
}
export function planOracleEmploymentResume(employmentEntries, formState) {
  const notReady = () => ({
    ready: false,
    matched: []
  });
  if (!formState?.ready || !formState.rows.length) return notReady();
  const normalizeMonth = value => {
    const normalized = normalizeText(value);
    const slashMatch = normalized.match(/^(\d{2})\/(\d{4})$/);
    const isoCandidate = slashMatch ? `${slashMatch[2]}-${slashMatch[1]}` : normalized;
    const isoMatch = isoCandidate.match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
    return isoMatch && +isoMatch[2] >= 1 && +isoMatch[2] <= 12 ? `${isoMatch[1]}-${isoMatch[2]}` : "";
  };
  const matched = [];
  const getJobTitle = entry => {
    const titles = ["Job Title", "Designation Title", "Position", "Title"].map(key => normalizeText(entry[key])).filter(Boolean);
    return new Set(titles).size === 1 ? titles[0] : "";
  };
  for (const row of formState.rows) {
    const fields = row.fields;
    const employer = normalizeText(fields["Employer Name"] || fields.Employer || fields.Company);
    const jobTitle = getJobTitle(fields);
    const startMonth = normalizeMonth(fields["Start Date"]);
    const endMonth = normalizeMonth(fields["End Date"]);
    if (!employer || !jobTitle || !startMonth || !row.current && !endMonth) return notReady();
    const matchingIndexes = employmentEntries.flatMap((entry, index) => {
      const currentValue = entry.isCurrent ?? entry["Current Job"];
      const isCurrent = ["yes", "true", "1", "y"].includes(normalizeText(currentValue));
      return currentValue == null || ["yes", "no", "true", "false", "1", "0", "y", "n"].includes(normalizeText(currentValue)) ? normalizeText(entry["Employer Name"] || entry.Employer || entry.Company) !== employer || getJobTitle(entry) !== jobTitle || normalizeMonth(entry["Start Date"] || entry.Start) !== startMonth || isCurrent !== row.current || (row.current ? normalizeMonth(entry["End Date"] || entry.End) : normalizeMonth(entry["End Date"] || entry.End) !== endMonth) ? [] : [index] : [];
    });
    if (matchingIndexes.length !== 1 || matched.some(matchedEntry => matchedEntry.index === matchingIndexes[0])) return notReady();
    matched.push({
      index: matchingIndexes[0],
      fields
    });
  }
  return {
    ready: true,
    matched
  };
}
