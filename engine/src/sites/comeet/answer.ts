export function normalizeComeetLabelText(text) {
  return (text || "").replace(/\s+/g, " ").replace(/\s+\*+\s*$/, "").trim();
}
export function isComeetRequiredField(input, labelElement) {
  if (input?.hasAttribute("required") || input?.getAttribute?.("aria-required") === "true" || labelElement?.querySelector("span.required-asterisk") || labelElement?.querySelector(".required-asterisk")?.textContent?.includes("*")) return true;
  const labelText = labelElement?.textContent?.trim() || "";
  return /^(?:required)$/i.test(labelText) || /\(\s*required\s*\)\s*$/i.test(labelText) || /\*\s*$/.test(labelText);
}
