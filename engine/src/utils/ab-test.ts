export function normalizeAbConfig(abTestResponse) {
  if (!abTestResponse || typeof abTestResponse !== "object" || !("config" in abTestResponse)) return {};
  const config = abTestResponse.config;
  return !config || typeof config !== "object" || Array.isArray(config) ? {} : config;
}
