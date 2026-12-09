import { sendToBackground } from "../../platform/messaging";
import { checkpoint } from "../../fill/methods/cancellation";
export async function waitForOracleProfileItemReady(kind, phase, buttonId?) {
  let response;
  checkpoint();
  try {
    response = await sendToBackground({
      name: "waitForOracleProfileItemReady",
      body: {
        kind,
        phase,
        buttonId,
        timeoutMs: phase === "add" ? 10000 : 5000
      }
    });
  } catch {}
  checkpoint();
  return response?.ready === true;
}
