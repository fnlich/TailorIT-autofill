var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readNativeCheckboxStroke(element, pseudoElement) {
  let style = window.getComputedStyle(element, pseudoElement);
  if ('""' !== style.content && "''" !== style.content
    || "block" !== style.display
    || "visible" !== style.visibility
    || "0" === style.opacity)
    return null;
  let matrixMatch = /^matrix\(([^)]+)\)$/.exec(style.transform),
    matrixValues = matrixMatch?.[1].split(",").map(part => Number(part.trim()));
  if (!matrixValues || 6 !== matrixValues.length || !matrixValues.every(Number.isFinite)) return null;
  let scale = Math.hypot(matrixValues[0], matrixValues[1]);
  return !(scale <= .01) && (scale >= .9 && scale <= 1.1 || null)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readNativeCheckboxStroke", () => readNativeCheckboxStroke)
