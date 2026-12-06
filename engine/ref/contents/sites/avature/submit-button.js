var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "AVATURE_TRACKING_BUTTON_XPATH",
    () => AVATURE_TRACKING_BUTTON_XPATH
  ),
  parcelHelpers.export(
    exports,
    "AVATURE_SUBMIT_BUTTON_XPATH",
    () => AVATURE_SUBMIT_BUTTON_XPATH
  ),
  parcelHelpers.export(
    exports,
    "AVATURE_FINAL_SUBMIT_BUTTON_XPATH",
    () => AVATURE_FINAL_SUBMIT_BUTTON_XPATH
  ),
  parcelHelpers.export(
    exports,
    "getAvatureSubmitButtonFromEventTarget",
    () => getAvatureSubmitButtonFromEventTarget
  );
let AVATURE_TRACKING_BUTTON_XPATH = '//button[(@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft"))] | //button[@type="submit" and (contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "next") or contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "continue") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "continue") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "submit") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "apply") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "finish"))] | //input[(@type="submit" or @type="button") and (@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft")) and not(contains(translate(@name, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@id, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back"))]',
  AVATURE_SUBMIT_BUTTON_XPATH = AVATURE_TRACKING_BUTTON_XPATH,
  AVATURE_FINAL_SUBMIT_BUTTON_XPATH = '//button[@type="submit" and (@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and (contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "submit") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "apply") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "finish")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft"))] | //input[(@type="submit" or @type="button") and (@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and (contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "submit") or contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "apply") or contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "finish")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft")) and not(contains(translate(@name, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@id, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back"))]';
function hasClassName(element, className) {
  return (element.getAttribute("class") || "").split(/\s+/).includes(className)
}
function getButtonText(element) {
  return (element.textContent || element.getAttribute("value") || element.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase()
}
function isBackOrDraftButton(button) {
  let buttonText = getButtonText(button),
    buttonName = (button.getAttribute("name") || "").toLowerCase(),
    buttonId = (button.getAttribute("id") || "").toLowerCase();
  return "back" === buttonName
    || buttonId.includes("back")
    || buttonText.includes("previous")
    || buttonText.includes("back")
    || buttonText.includes("draft")
}
function isSaveButton(button) {
  let buttonId = button.getAttribute("id") || "",
    buttonName = button.getAttribute("name") || "";
  return "save" === buttonName || "saveButton" === buttonId || buttonId.endsWith("-save") || hasClassName(button, "saveButton")
}
function hasSubmitLikeText(button) {
  let buttonText = getButtonText(button),
    buttonValue = (button.getAttribute("value") || "").trim().toLowerCase();
  return /(^|\b)(next|continue|submit|apply|finish)(\b|$)/.test(buttonText) || buttonValue.includes("continue")
}
function getAvatureSubmitButtonFromEventTarget(target) {
  if (!target || "function" != typeof target.closest) return null;
  let button = target.closest("button, input");
  if (!button) return null;
  let tagName = button.tagName.toLowerCase();
  if ("button" !== tagName && "input" !== tagName) return null;
  let buttonType = (button.getAttribute("type") || "").toLowerCase(),
    className = button.getAttribute("class") || "";
  return isBackOrDraftButton(button)
    ? null
    : "button" === tagName
      ? isSaveButton(button) || className.includes("submit") || "submit" === buttonType && hasSubmitLikeText(button)
        ? button
        : null
      : ("submit" === buttonType || "button" === buttonType) && (isSaveButton(button) || className.includes("submit"))
        ? button
        : null
}
