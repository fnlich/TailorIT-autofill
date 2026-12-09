import { delay } from "./delay";
import { checkpoint } from "../fill/methods/cancellation";
async function _default(getTarget, shouldAbort: any = () => false, maxAttempts = 15) {
  let attempt = 0;
  let target = null;
  checkpoint();
  while (attempt < maxAttempts) {
    checkpoint();
    const isAborted = shouldAbort?.();
    checkpoint();
    if (isAborted) return null;
    target = getTarget();
    checkpoint();
    if (target) break;
    await delay(100);
    attempt += 1;
  }
  return target;
}
export default _default;
