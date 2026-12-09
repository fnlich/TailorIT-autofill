// Stands in for @plasmohq/messaging in the reference's modules: sendToBackground({name, body}) asks the extension's worker
// over the engine's port (runtime.ts), where src/background/engine answers each reference message by name.
import { request } from "./runtime";
export function sendToBackground({
  name,
  body
}: Record<string, any> = {}) {
  return request(String(name), body);
}

/** The reference relays page messages through this for its own web app; the engine runs on applicant-tracking pages
 *  only, so nothing is relayed. */
export function relayMessage() {
  return () => {};
}
export function sendToContentScript() {
  return Promise.resolve(undefined);
}
export function sendViaRelay() {
  return Promise.resolve(undefined);
}
