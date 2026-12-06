var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTailoritAgentPageUrl", () => isTailoritAgentPageUrl),
  parcelHelpers.export(
    exports,
    "shouldSyncResumeToAutofillOnUrl",
    () => shouldSyncResumeToAutofillOnUrl
  );
var _envResolver = require("~api/env-resolver");
let DEFAULT_TAILORIT_ORIGIN = "https://tailorit.org",
  getCurrentHref = () => "undefined" != typeof window && window.location?.href ? window.location.href : DEFAULT_TAILORIT_ORIGIN,
  isAgentPathname = pathname => "/agent" === pathname || pathname.startsWith("/agent/"),
  isTailoritAgentPageUrl = url => {
    try {
      let parsedUrl = new URL(url, getCurrentHref());
      return (0, _envResolver.agentDomains).includes(parsedUrl.hostname) && isAgentPathname(parsedUrl.pathname)
    } catch {
      return false
    }
  },
  shouldSyncResumeToAutofillOnUrl = url => !isTailoritAgentPageUrl(url)
