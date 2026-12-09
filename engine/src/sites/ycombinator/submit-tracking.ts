export function resolveYCombinatorSubmitButton(target) {
  const closestFn = target?.closest;
  if (typeof closestFn !== "function") return null;
  const button = closestFn.call(target, "button");
  return !button || button.tagName.toLowerCase() !== "button" || (button.getAttribute("type") || "").toLowerCase() !== "submit" || button.disabled || button.hasAttribute("disabled") ? null : button;
}
export function getYCombinatorSubmitButton(root = document) {
  return Array.from(root.querySelectorAll('button[type="submit"]')).find(button => resolveYCombinatorSubmitButton(button) === button) || null;
}
