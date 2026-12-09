const normalizePhoneDigits = value => value.replace(/[\s().-]/g, "").replace(/^\+/, "");
export function isSmartRecruitersTextCommitted(input, expectedValue) {
  if (input.type !== "tel") return input.value.trim() === expectedValue.trim();
  const expectedDigits = normalizePhoneDigits(expectedValue);
  if (!/^\d+$/.test(expectedDigits) || normalizePhoneDigits(input.value) !== expectedDigits || !input.isConnected || input.disabled || input.readOnly || input.matches(":disabled") || !input.checkValidity() || input.getAttribute("aria-invalid") === "true") return false;
  const splInputHost = input.getRootNode().host;
  return splInputHost?.tagName.toLowerCase() !== "spl-input" || splInputHost.getAttribute("aria-invalid") !== "true" && (typeof splInputHost.value !== "string" || normalizePhoneDigits(splInputHost.value) === expectedDigits);
}
