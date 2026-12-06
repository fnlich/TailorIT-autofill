var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "clearOracleDeclinedRaceCheckboxes",
    () => clearOracleDeclinedRaceCheckboxes
  ),
  parcelHelpers.export(
    exports,
    "selectOracleExplicitRaceOptOut",
    () => selectOracleExplicitRaceOptOut
  ),
  parcelHelpers.export(
    exports,
    "clearOracleOptedOutVisualRace",
    () => clearOracleOptedOutVisualRace
  );
var _messaging = require("@plasmohq/messaging");
async function clearOracleDeclinedRaceCheckboxes(answer) {
  return syncOracleRaceCheckboxes(answer, false)
}
async function selectOracleExplicitRaceOptOut(answer) {
  return syncOracleRaceCheckboxes(answer, true)
}
async function syncOracleRaceCheckboxes(answer, shouldSelectOptOut) {
  if ("Decline to state" !== answer) return [];
  let isVisible = element => element.isConnected && element.checkVisibility({ checkVisibilityCSS: true }),
    expectedLabels = shouldSelectOptOut
      ? [
        "Select the races you identify with (Select all that apply).",
        "Select the races you identify with.", "Select the races you identify with"
      ]
      : ["Select the races you identify with.", "Race (select all that apply)"],
    raceRows = Array.from(document.querySelectorAll(".input-row"))
      .filter(row => isVisible(row) && expectedLabels.includes(row.querySelector(".input-row__label")?.textContent?.trim() || ""));
  if (1 !== raceRows.length) return [];
  let raceRow = raceRows[0],
    flowBlock = raceRow.closest("apply-flow-block, quick-apply-flow-block"),
    rowLabel = raceRow.querySelector(".input-row__label").textContent.trim(),
    labelledBy = raceRow.getAttribute("aria-labelledby") || "";
  if (!flowBlock
    || !/^US-STANDARD-ORA_ETHNICITY_US_OTHERS-STANDARD-\d+-label$/.test(labelledBy)
    || raceRow.querySelector(".input-row__label")?.id !== labelledBy
    || raceRow.querySelector(".input-row__label--required")
    || "true" === raceRow.getAttribute("aria-required"))
    return [];
  let expectedOptions = new Map([
      ["7", "American Indian or Alaska Native"],
      ["5", "Asian"],
      ["3", "Black or African American"],
      ["6", "Native Hawaiian or other Pacific Islander"],
      ["1", "White"]
    ]),
    checkboxes = Array.from(raceRow.querySelectorAll("input")),
    isNoAnswerLayout = shouldSelectOptOut && "Select the races you identify with." === rowLabel && 7 === checkboxes.length,
    isUkLayout = shouldSelectOptOut && "Select the races you identify with." === rowLabel && 23 === checkboxes.length,
    isSixOptionLayout = shouldSelectOptOut && "Select the races you identify with." === rowLabel && 6 === checkboxes.length,
    hasDeclineOption = isSixOptionLayout && checkboxes.some(checkbox => "QD_1" === checkbox.value),
    isNoPeriodSixOptionLayout = shouldSelectOptOut && "Select the races you identify with" === rowLabel && 6 === checkboxes.length,
    hasNotWishOption = isSixOptionLayout && checkboxes.some(checkbox => "9" === checkbox.value),
    optOutValue = isNoPeriodSixOptionLayout || hasNotWishOption
      ? "9"
      : isNoAnswerLayout
        ? "XX_NO_ANSWER"
        : isUkLayout ? "NOTSTATED" : hasDeclineOption ? "QD_1" : isSixOptionLayout ? "NS" : "IHG_NOT_DISCLOSE";
  if (shouldSelectOptOut) {
    if (isNoPeriodSixOptionLayout) expectedOptions.set("9", "I choose not to disclose");
    else if (hasNotWishOption) expectedOptions.set("9", "I do not wish to provide this information");
    else if (hasDeclineOption) expectedOptions.set("QD_1", "Decline to Self-Identify");
    else if (isSixOptionLayout) expectedOptions.set("NS", "Choose Not to Specify");
    else if (isUkLayout)
      for (let[ukValue, ukLabel]of [
        ["E2", "Any Other"],
        ["C3", "Asian - Bangladeshi"],
        ["C1", "Asian - Indian"],
        ["C2", "Asian - Pakistani"],
        ["D2", "Black - African"],
        ["D1", "Black - Caribbean"],
        ["E1", "Chinese"],
        ["ORA_HRX_MIXED", "Mixed"],
        ["B4", "Mixed - Any other Mixed/multiple ethnic background"],
        ["B3", "Mixed - White and Asian"],
        ["B2", "Mixed - White and Black African"],
        ["B1", "Mixed - White and Black Caribbean"],
        ["E3", "Other - Arab"],
        ["NOTSTATED", "Prefer Not to Say"],
        ["A0", "White - Any other White background"],
        ["A1", "White - English/Welsh/Scottish/Northern Irish/British"],
        ["A3", "White - Gypsy or Irish Traveller"],
        ["A2", "White - Irish"]
      ])
        expectedOptions.set(ukValue, ukLabel);
    else if (isNoAnswerLayout)
      expectedOptions.set("XX_TWO_OR_MORE", "Two or more"),
        expectedOptions.set("XX_NO_ANSWER", "I do not want to answer");
    else {
      if (14 !== checkboxes.length || "Select the races you identify with (Select all that apply)." !== rowLabel)
        return [];
      for (let[sgValue, sgLabel]of [
        ["10", "African"],
        ["E2", "Any Other"],
        ["E1", "Chinese"],
        ["SG_E", "Eurasian"],
        ["IHG_NOT_DISCLOSE", "I choose not to disclose"],
        ["SG_I", "Indian"],
        ["SG_M", "Malay"],
        ["65", "New Zealand European"],
        ["A0", "White - Any other White background"]
      ])
        expectedOptions.set(sgValue, sgLabel)
    }
  }
  if (6 !== checkboxes.length
    || shouldSelectOptOut
    || (checkboxes.some(checkbox => "15" === checkbox.value)
      ? expectedOptions.set("15", "Black")
      : expectedOptions.set("NSPEC", "Not Specified")),
    7 !== checkboxes.length
      || shouldSelectOptOut
      || (expectedOptions.set("9", "Middle Eastern or North African"),
        expectedOptions.set("XXAU", "Declined to State - AU")),
    9 === checkboxes.length
      && (expectedOptions.set("15", "Black"),
        expectedOptions.set("CAUCAS", "Caucasian"),
        expectedOptions.set("NSPEC", "Not Specified"),
        expectedOptions.set("Z", "Two or More Races")),
    checkboxes.length !== expectedOptions.size
      || new Set(checkboxes.map(checkbox => checkbox.value)).size !== expectedOptions.size)
    return [];
  let checkboxLabels = checkboxes.map(checkbox => Array.from(raceRow.querySelectorAll("label.apply-flow-input-checkbox"))
      .filter(label => label.htmlFor === checkbox.id)),
    isRowIntact = () => isVisible(raceRow)
      && raceRow.closest("apply-flow-block, quick-apply-flow-block") === flowBlock
      && raceRow.getAttribute("aria-labelledby") === labelledBy
      && !raceRow.querySelector(".input-row__label--required")
      && !raceRow.closest('[inert], [aria-disabled="true"]')
      && checkboxes.every((checkbox, index) => checkbox.isConnected
        && checkbox.closest(".input-row") === raceRow
        && "checkbox" === checkbox.type
        && checkbox.id === `dq-option-${checkbox.value}`
        && expectedOptions.has(checkbox.value)
        && !checkbox.disabled
        && !checkbox.readOnly
        && !checkbox.required
        && "true" !== checkbox.getAttribute("aria-required")
        && /checked\s*:/.test(checkbox.getAttribute("data-bind") || "")
        && 1 === checkboxLabels[index].length
        && checkboxLabels[index][0].htmlFor === checkbox.id
        && checkboxLabels[index][0].parentElement === checkbox.parentElement
        && isVisible(checkboxLabels[index][0])
        && checkboxLabels[index][0].querySelector(".apply-flow-input-checkbox__label")?.textContent?.trim() === expectedOptions.get(checkbox.value));
  if (!isRowIntact()) return [];
  let hasChanged = false;
  for (let i = 0; i < checkboxes.length; i++) {
    if (!isRowIntact()) return [];
    let shouldCheck = shouldSelectOptOut && checkboxes[i].value === optOutValue;
    if (checkboxes[i].checked !== shouldCheck) {
      if (checkboxLabels[i][0].click(),
        checkboxes[i].checked !== shouldCheck) return [];
      hasChanged = true
    }
  }
  return (hasChanged || shouldSelectOptOut)
    && isRowIntact()
    && checkboxes.every(checkbox => checkbox.checked === (shouldSelectOptOut && checkbox.value === optOutValue))
    ? [rowLabel]
    : []
}
async function clearOracleOptedOutVisualRace() {
  let timeoutId;
  let isVisible = element => element.isConnected && element.checkVisibility({ checkVisibilityCSS: true }),
    getRowLabel = row => row.querySelector(".input-row__label")?.textContent?.replace(/\s+/g, " ").trim(),
    rows = Array.from(document.querySelectorAll(".input-row")).filter(isVisible),
    optOutRows = rows.filter(row => "I choose not to disclose my ethnicity or race" === getRowLabel(row)),
    visualRaceRows = rows.filter(row => "Visually identified Ethnicity or Race" === getRowLabel(row));
  if (1 !== optOutRows.length || 1 !== visualRaceRows.length) return [];
  let optOutInput = optOutRows[0].querySelector('input[role="combobox"]'),
    visualRaceInput = visualRaceRows[0].querySelector('input[role="combobox"]'),
    flowBlock = optOutInput?.closest("apply-flow-block");
  if (!optOutInput
    || !visualRaceInput
    || !flowBlock
    || visualRaceInput.closest("apply-flow-block") !== flowBlock
    || !isVisible(optOutInput)
    || !isVisible(visualRaceInput)
    || "Yes" !== optOutInput.value.trim()
    || !optOutInput.id
    || !optOutInput.name
    || "US-DDF-OraHrxVIEthinicity-PER_INFORMATION20" !== visualRaceInput.name
    || !visualRaceInput.id
    || visualRaceInput.required
    || "true" === visualRaceInput.getAttribute("aria-required")
    || visualRaceRows[0].querySelector(".input-row__label--required")
    || "true" === optOutInput.getAttribute("aria-expanded")
    || "true" === visualRaceInput.getAttribute("aria-expanded"))
    return [];
  let pageUrl = location.href;
  try {
    let selectionResult = await Promise.race([
      (0, _messaging.sendToBackground)({
        name: "readOracleStaticSelectOptions",
        body: { id: optOutInput.id, name: optOutInput.name, readSelection: true }
      }),
      new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(undefined), 1e3)
      })
    ]);
    if (!selectionResult?.committed
      || location.href !== pageUrl
      || !isVisible(optOutInput)
      || !isVisible(visualRaceInput)
      || "Yes" !== optOutInput.value.trim()
      || optOutInput.closest("apply-flow-block") !== flowBlock
      || visualRaceInput.closest("apply-flow-block") !== flowBlock)
      return [];
    let resetButtons = Array.from(visualRaceRows[0].querySelectorAll("button"))
      .filter(button => isVisible(button)
        && button.id === `${visualRaceInput.id}-reset-button`
        && "Remove value for the Visually identified Ethnicity or Race field." === button.getAttribute("aria-label")
        && !button.disabled);
    if (1 !== resetButtons.length || !visualRaceInput.value.trim()) return [];
    resetButtons[0].click();
    for (let attempt = 0; attempt < 20
      && location.href === pageUrl
      && isVisible(visualRaceInput)
      && isVisible(optOutInput)
      && "Yes" === optOutInput.value.trim(); attempt++) {
      if (!visualRaceInput.value.trim() && !isVisible(resetButtons[0])) return ["Visually identified Ethnicity or Race"];
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    return []
  } catch {
    return []
  } finally {
    timeoutId && clearTimeout(timeoutId)
  }
}
