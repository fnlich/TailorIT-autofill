import { sendToBackground } from "../../platform/messaging";
import { waitForCondition } from "../../fill/methods/observer";
import { isOracleRecruitmentSourceDetail } from "./answer";
export async function settleOracleRecruitmentSourceDetail(field, expectedValue) {
  let timeoutId;
  if (!isOracleRecruitmentSourceDetail(field) || !expectedValue?.trim()) return false;
  const input = field.$input;
  const inputRow = input.closest(".input-row");
  const inputId = input.id;
  const inputName = input.name;
  const sourceUrl = window.location.href;
  const isStillSettled = () => isOracleRecruitmentSourceDetail(field) && input.id === inputId && input.name === inputName && window.location.href === sourceUrl && input.value.trim() === expectedValue.trim() && input.getAttribute("aria-invalid") !== "true" && input.validity.valid;
  if (!isStillSettled()) return false;
  if (input.getAttribute("aria-expanded") === "true") {
    const closeButtons = Array.from(inputRow.querySelectorAll("button")).filter(button => button.id === `${inputId}-toggle-button` && button.closest(".input-row") === inputRow && !button.disabled && /^Close the drop-down list\b/i.test(button.getAttribute("aria-label") || "") && button.checkVisibility({
      checkOpacity: true,
      checkVisibilityCSS: true
    }));
    if (closeButtons.length !== 1) return false;
    closeButtons[0].click();
  }
  if (!(await waitForCondition(() => isStillSettled() && input.getAttribute("aria-expanded") === "false", {
    timeout: 1000,
    interval: 50,
    observeTarget: inputRow
  }))) return false;
  try {
    const selectionResponse = await Promise.race([sendToBackground({
      name: "readOracleStaticSelectOptions",
      body: {
        id: inputId,
        name: inputName,
        readSelection: true
      }
    }), new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(null), 1500);
    })]);
    return isStillSettled() && input.getAttribute("aria-expanded") === "false" && selectionResponse?.committed === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}
