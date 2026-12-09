import { sendToBackground } from "../../platform/messaging";
export async function clearOracleDeclinedRaceCheckboxes(answer) {
  return syncOracleRaceCheckboxes(answer, false);
}
export async function selectOracleExplicitRaceOptOut(answer) {
  return syncOracleRaceCheckboxes(answer, true);
}
async function syncOracleRaceCheckboxes(answer, shouldSelectOptOut) {
  if (answer !== "Decline to state") return [];
  const isVisible = element => element.isConnected && element.checkVisibility({
    checkVisibilityCSS: true
  });
  const expectedLabels = shouldSelectOptOut ? ["Select the races you identify with (Select all that apply).", "Select the races you identify with.", "Select the races you identify with"] : ["Select the races you identify with.", "Race (select all that apply)"];
  const raceRows = Array.from(document.querySelectorAll(".input-row")).filter(row => isVisible(row) && expectedLabels.includes(row.querySelector(".input-row__label")?.textContent?.trim() || ""));
  if (raceRows.length !== 1) return [];
  const raceRow = raceRows[0];
  const flowBlock = raceRow.closest("apply-flow-block, quick-apply-flow-block");
  const rowLabel = raceRow.querySelector(".input-row__label").textContent.trim();
  const labelledBy = raceRow.getAttribute("aria-labelledby") || "";
  if (!flowBlock || !/^US-STANDARD-ORA_ETHNICITY_US_OTHERS-STANDARD-\d+-label$/.test(labelledBy) || raceRow.querySelector(".input-row__label")?.id !== labelledBy || raceRow.querySelector(".input-row__label--required") || raceRow.getAttribute("aria-required") === "true") return [];
  const expectedOptions = new Map([["7", "American Indian or Alaska Native"], ["5", "Asian"], ["3", "Black or African American"], ["6", "Native Hawaiian or other Pacific Islander"], ["1", "White"]]);
  const checkboxes = Array.from(raceRow.querySelectorAll("input"));
  const isNoAnswerLayout = shouldSelectOptOut && rowLabel === "Select the races you identify with." && checkboxes.length === 7;
  const isUkLayout = shouldSelectOptOut && rowLabel === "Select the races you identify with." && checkboxes.length === 23;
  const isSixOptionLayout = shouldSelectOptOut && rowLabel === "Select the races you identify with." && checkboxes.length === 6;
  const hasDeclineOption = isSixOptionLayout && checkboxes.some(checkbox => checkbox.value === "QD_1");
  const isNoPeriodSixOptionLayout = shouldSelectOptOut && rowLabel === "Select the races you identify with" && checkboxes.length === 6;
  const hasNotWishOption = isSixOptionLayout && checkboxes.some(checkbox => checkbox.value === "9");
  const optOutValue = isNoPeriodSixOptionLayout || hasNotWishOption ? "9" : isNoAnswerLayout ? "XX_NO_ANSWER" : isUkLayout ? "NOTSTATED" : hasDeclineOption ? "QD_1" : isSixOptionLayout ? "NS" : "IHG_NOT_DISCLOSE";
  if (shouldSelectOptOut) {
    if (isNoPeriodSixOptionLayout) expectedOptions.set("9", "I choose not to disclose");else if (hasNotWishOption) expectedOptions.set("9", "I do not wish to provide this information");else if (hasDeclineOption) expectedOptions.set("QD_1", "Decline to Self-Identify");else if (isSixOptionLayout) expectedOptions.set("NS", "Choose Not to Specify");else if (isUkLayout) for (const [ukValue, ukLabel] of [["E2", "Any Other"], ["C3", "Asian - Bangladeshi"], ["C1", "Asian - Indian"], ["C2", "Asian - Pakistani"], ["D2", "Black - African"], ["D1", "Black - Caribbean"], ["E1", "Chinese"], ["ORA_HRX_MIXED", "Mixed"], ["B4", "Mixed - Any other Mixed/multiple ethnic background"], ["B3", "Mixed - White and Asian"], ["B2", "Mixed - White and Black African"], ["B1", "Mixed - White and Black Caribbean"], ["E3", "Other - Arab"], ["NOTSTATED", "Prefer Not to Say"], ["A0", "White - Any other White background"], ["A1", "White - English/Welsh/Scottish/Northern Irish/British"], ["A3", "White - Gypsy or Irish Traveller"], ["A2", "White - Irish"]]) expectedOptions.set(ukValue, ukLabel);else if (isNoAnswerLayout) {
      expectedOptions.set("XX_TWO_OR_MORE", "Two or more");
      expectedOptions.set("XX_NO_ANSWER", "I do not want to answer");
    } else {
      if (checkboxes.length !== 14 || rowLabel !== "Select the races you identify with (Select all that apply).") return [];
      for (const [sgValue, sgLabel] of [["10", "African"], ["E2", "Any Other"], ["E1", "Chinese"], ["SG_E", "Eurasian"], ["IHG_NOT_DISCLOSE", "I choose not to disclose"], ["SG_I", "Indian"], ["SG_M", "Malay"], ["65", "New Zealand European"], ["A0", "White - Any other White background"]]) expectedOptions.set(sgValue, sgLabel);
    }
  }
  if (!(checkboxes.length !== 6 || shouldSelectOptOut)) if (checkboxes.some(checkbox => checkbox.value === "15")) expectedOptions.set("15", "Black");else expectedOptions.set("NSPEC", "Not Specified");
  if (!(checkboxes.length !== 7 || shouldSelectOptOut)) {
    expectedOptions.set("9", "Middle Eastern or North African");
    expectedOptions.set("XXAU", "Declined to State - AU");
  }
  if (checkboxes.length === 9) {
    expectedOptions.set("15", "Black");
    expectedOptions.set("CAUCAS", "Caucasian");
    expectedOptions.set("NSPEC", "Not Specified");
    expectedOptions.set("Z", "Two or More Races");
  }
  if (checkboxes.length !== expectedOptions.size || new Set(checkboxes.map(checkbox => checkbox.value)).size !== expectedOptions.size) return [];
  const checkboxLabels = checkboxes.map(checkbox => Array.from(raceRow.querySelectorAll<HTMLLabelElement>("label.apply-flow-input-checkbox")).filter(label => label.htmlFor === checkbox.id));
  const isRowIntact = () => isVisible(raceRow) && raceRow.closest("apply-flow-block, quick-apply-flow-block") === flowBlock && raceRow.getAttribute("aria-labelledby") === labelledBy && !raceRow.querySelector(".input-row__label--required") && !raceRow.closest('[inert], [aria-disabled="true"]') && checkboxes.every((checkbox, index) => checkbox.isConnected && checkbox.closest(".input-row") === raceRow && checkbox.type === "checkbox" && checkbox.id === `dq-option-${checkbox.value}` && expectedOptions.has(checkbox.value) && !checkbox.disabled && !checkbox.readOnly && !checkbox.required && checkbox.getAttribute("aria-required") !== "true" && /checked\s*:/.test(checkbox.getAttribute("data-bind") || "") && checkboxLabels[index].length === 1 && (checkboxLabels[index][0] as any).htmlFor === checkbox.id && checkboxLabels[index][0].parentElement === checkbox.parentElement && isVisible(checkboxLabels[index][0]) && checkboxLabels[index][0].querySelector(".apply-flow-input-checkbox__label")?.textContent?.trim() === expectedOptions.get(checkbox.value));
  if (!isRowIntact()) return [];
  let hasChanged = false;
  for (let i = 0; i < checkboxes.length; i++) {
    if (!isRowIntact()) return [];
    const shouldCheck = shouldSelectOptOut && checkboxes[i].value === optOutValue;
    if (checkboxes[i].checked !== shouldCheck) {
      (checkboxLabels[i][0] as HTMLElement).click();
      if (checkboxes[i].checked !== shouldCheck) return [];
      hasChanged = true;
    }
  }
  return (hasChanged || shouldSelectOptOut) && isRowIntact() && checkboxes.every(checkbox => checkbox.checked === (shouldSelectOptOut && checkbox.value === optOutValue)) ? [rowLabel] : [];
}
export async function clearOracleOptedOutVisualRace() {
  let timeoutId;
  const isVisible = element => element.isConnected && element.checkVisibility({
    checkVisibilityCSS: true
  });
  const getRowLabel = row => row.querySelector(".input-row__label")?.textContent?.replace(/\s+/g, " ").trim();
  const rows = Array.from(document.querySelectorAll(".input-row")).filter(isVisible);
  const optOutRows = rows.filter(row => getRowLabel(row) === "I choose not to disclose my ethnicity or race");
  const visualRaceRows = rows.filter(row => getRowLabel(row) === "Visually identified Ethnicity or Race");
  if (optOutRows.length !== 1 || visualRaceRows.length !== 1) return [];
  const optOutInput = optOutRows[0].querySelector<HTMLInputElement>('input[role="combobox"]');
  const visualRaceInput = visualRaceRows[0].querySelector<HTMLInputElement>('input[role="combobox"]');
  const flowBlock = optOutInput?.closest("apply-flow-block");
  if (!optOutInput || !visualRaceInput || !flowBlock || visualRaceInput.closest("apply-flow-block") !== flowBlock || !isVisible(optOutInput) || !isVisible(visualRaceInput) || optOutInput.value.trim() !== "Yes" || !optOutInput.id || !optOutInput.name || visualRaceInput.name !== "US-DDF-OraHrxVIEthinicity-PER_INFORMATION20" || !visualRaceInput.id || visualRaceInput.required || visualRaceInput.getAttribute("aria-required") === "true" || visualRaceRows[0].querySelector(".input-row__label--required") || optOutInput.getAttribute("aria-expanded") === "true" || visualRaceInput.getAttribute("aria-expanded") === "true") return [];
  const pageUrl = location.href;
  try {
    const selectionResult = await Promise.race([sendToBackground({
      name: "readOracleStaticSelectOptions",
      body: {
        id: optOutInput.id,
        name: optOutInput.name,
        readSelection: true
      }
    }), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(undefined), 1000);
    })]);
    if (!selectionResult?.committed || location.href !== pageUrl || !isVisible(optOutInput) || !isVisible(visualRaceInput) || optOutInput.value.trim() !== "Yes" || optOutInput.closest("apply-flow-block") !== flowBlock || visualRaceInput.closest("apply-flow-block") !== flowBlock) return [];
    const resetButtons = Array.from(visualRaceRows[0].querySelectorAll("button")).filter(button => isVisible(button) && button.id === `${visualRaceInput.id}-reset-button` && button.getAttribute("aria-label") === "Remove value for the Visually identified Ethnicity or Race field." && !button.disabled);
    if (resetButtons.length !== 1 || !visualRaceInput.value.trim()) return [];
    resetButtons[0].click();
    for (let attempt = 0; attempt < 20 && location.href === pageUrl && isVisible(visualRaceInput) && isVisible(optOutInput) && optOutInput.value.trim() === "Yes"; attempt++) {
      if (!visualRaceInput.value.trim() && !isVisible(resetButtons[0])) return ["Visually identified Ethnicity or Race"];
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return [];
  } catch {
    return [];
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
