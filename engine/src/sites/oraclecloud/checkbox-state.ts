export function readNativeCheckboxStroke(element, pseudoElement) {
  const style = window.getComputedStyle(element, pseudoElement);
  if (style.content !== '""' && style.content !== "''" || style.display !== "block" || style.visibility !== "visible" || style.opacity === "0") return null;
  const matrixMatch = /^matrix\(([^)]+)\)$/.exec(style.transform);
  const matrixValues = matrixMatch?.[1].split(",").map(part => Number(part.trim()));
  if (!matrixValues || matrixValues.length !== 6 || !matrixValues.every(Number.isFinite)) return null;
  const scale = Math.hypot(matrixValues[0], matrixValues[1]);
  return !(scale <= 0.01) && (scale >= 0.9 && scale <= 1.1 || null);
}
