import { isAutofillListenerReady } from "../../core/autofill-listener-readiness";
export function isSidebarReady(root = document) {
  return isAutofillListenerReady(root) && !!root.querySelector("#tailorit-helper-plugin")?.shadowRoot?.querySelector("#tailorit-helper-root");
}
