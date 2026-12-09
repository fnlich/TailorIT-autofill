export function isAutofillStreamEnabled(config) {
  const streamEnabled = config instanceof Map ? config.get("autofillStreamEnabled") : config && typeof config === "object" && !Array.isArray(config) ? config.autofillStreamEnabled : undefined;
  return streamEnabled !== false;
}
