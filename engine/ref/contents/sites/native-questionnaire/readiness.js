var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isSidebarReady", () => isSidebarReady);
var _autofillListenerReadiness = require("~core/autofill-listener-readiness");
function isSidebarReady(root = document) {
  return (0, _autofillListenerReadiness.isAutofillListenerReady)(root)
    && !!root.querySelector("#tailorit-helper-plugin")?.shadowRoot?.querySelector("#tailorit-helper-root")
}
