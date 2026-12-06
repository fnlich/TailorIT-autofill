// Stands in for the reference's src/api/env-resolver.js, which named the reference's own backend. The engine never
// talks to any server itself: every request goes through the extension's worker (runtime.js) to TailorIT. The address
// below is a reserved, never-resolving name (RFC 2606), so a call some vendored module made directly fails at once
// instead of reaching anyone; scripts/check-build.mjs fails a build whose engine names the old backend.
export const API_DOMAIN = 'https://engine.invalid';
export const HOST_DOMAIN = 'https://engine.invalid';
export const COOKIE_DOMAIN = '.engine.invalid';
export const IS_TEST_BUILD = false;
export const agentDomains = [];
export function resolveEnvConfig() {
  return { apiDomain: API_DOMAIN, hostDomain: HOST_DOMAIN, cookieDomain: COOKIE_DOMAIN };
}
