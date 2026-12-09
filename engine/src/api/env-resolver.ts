// Stands in for the reference's src/api/env-resolver.js, which named the reference's own backend. The engine never
// talks to any server itself: every request goes through the extension's worker (platform/runtime.ts) to TailorIT. The address
// below is a reserved, never-resolving name (RFC 2606), so a call one of the reference's modules made directly fails at once
// instead of reaching anyone; scripts/check-build.mjs fails a build whose engine names the old backend.
import { API_DOMAIN, HOST_DOMAIN, COOKIE_DOMAIN, IS_TEST_BUILD } from "../constants/api";
export { API_DOMAIN };
export { HOST_DOMAIN };
export { COOKIE_DOMAIN };
export { IS_TEST_BUILD };
export const agentDomains = [];
export function resolveEnvConfig() {
  return {
    apiDomain: API_DOMAIN,
    hostDomain: HOST_DOMAIN,
    cookieDomain: COOKIE_DOMAIN
  };
}
