import { isAutofillStreamEnabled } from "../../core/autofill-stream-config";
import { CancelledError } from "./cancellation";
export function readAutofillStreamEnabled(fetchAutofillConfig, signal) {
  return signal?.aborted ? Promise.reject(new CancelledError()) : new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", handleAbort);
    };
    const finish = isEnabled => {
      cleanup();
      resolve(isEnabled);
    };
    const handleAbort = () => {
      cleanup();
      reject(new CancelledError());
    };
    const timeoutId = setTimeout(() => finish(true), 1000);
    signal?.addEventListener("abort", handleAbort, {
      once: true
    });
    Promise.resolve().then(fetchAutofillConfig).then(config => finish(isAutofillStreamEnabled(config)), () => finish(true));
  });
}
