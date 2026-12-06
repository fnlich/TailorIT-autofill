var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "shouldSkipLabel", () => shouldSkipLabel),
  parcelHelpers.export(exports, "getLabelText", () => getLabelText),
  parcelHelpers.export(exports, "removeSpecialCharacters", () => removeSpecialCharacters),
  parcelHelpers.export(exports, "triggerTabEvent", () => triggerTabEvent);
let shouldSkipLabel = labelElement => {
  let className = labelElement.className;
  return className && className.includes("offscreen")
};
function getLabelText(labelElement) {
  let firstLine = labelElement.textContent.trim().split("\n")[0];
  return firstLine ? firstLine.replace(/[\u2731*]/g, "").trim() : ""
}
function removeSpecialCharacters(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "")
}
function triggerTabEvent(element) {
  let tabEvent = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Tab", keyCode: 9, which: 9 });
  element.dispatchEvent(tabEvent)
}
