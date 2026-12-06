var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "settleOracleRecruitmentSourceDetail",
    () => settleOracleRecruitmentSourceDetail
  );
var _messaging = require("@plasmohq/messaging"),
  _observer = require("~contents/methods/observer"),
  _answer = require("./answer");
async function settleOracleRecruitmentSourceDetail(field, expectedValue) {
  let timeoutId;
  if (!(0, _answer.isOracleRecruitmentSourceDetail)(field) || !expectedValue?.trim()) return false;
  let input = field.$input,
    inputRow = input.closest(".input-row"),
    inputId = input.id,
    inputName = input.name,
    sourceUrl = window.location.href,
    isStillSettled = () => (0, _answer.isOracleRecruitmentSourceDetail)(field)
      && input.id === inputId
      && input.name === inputName
      && window.location.href === sourceUrl
      && input.value.trim() === expectedValue.trim()
      && "true" !== input.getAttribute("aria-invalid")
      && input.validity.valid;
  if (!isStillSettled()) return false;
  if ("true" === input.getAttribute("aria-expanded")) {
    let closeButtons = Array.from(inputRow.querySelectorAll("button"))
      .filter(button => button.id === `${inputId}-toggle-button`
        && button.closest(".input-row") === inputRow
        && !button.disabled
        && /^Close the drop-down list\b/i.test(button.getAttribute("aria-label") || "")
        && button.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }));
    if (1 !== closeButtons.length) return false;
    closeButtons[0].click()
  }
  if (!await (0, _observer.waitForCondition)(
    () => isStillSettled() && "false" === input.getAttribute("aria-expanded"),
    { timeout: 1e3, interval: 50, observeTarget: inputRow }
  ))
    return false;
  try {
    let selectionResponse = await Promise.race([
      (0, _messaging.sendToBackground)({
        name: "readOracleStaticSelectOptions",
        body: { id: inputId, name: inputName, readSelection: true }
      }),
      new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(null), 1500)
      })
    ]);
    return isStillSettled() && "false" === input.getAttribute("aria-expanded") && selectionResponse?.committed === true
  } catch {
    return false
  } finally {
    clearTimeout(timeoutId)
  }
}
