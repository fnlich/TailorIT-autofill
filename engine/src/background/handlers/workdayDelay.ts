import { WORKER_TIMED_WAIT_MAX_MS } from "../../constants/fill/methods";
/**
 * The worker's timer for a wait of a hidden document's filler (fill/methods/cancellation.ts hiddenWorkerTimer): answers
 * `{elapsed: true}` `ms` after it was asked, by the worker's own timer, which Chrome does not hold back as it holds back
 * a hidden page's. 2026-12-09 (the owner: "every element filled and the application completed end to end with no human,
 * in every case, including background tabs and unfocused windows"): for every frame of the engine, up to
 * WORKER_TIMED_WAIT_MAX_MS. The reference answered *.myworkdayjobs.com senders alone, and 2 s at most, so Workday's
 * myworkdaysite.com and every other site waited on the page's timers. The engine's port is accepted only from a document
 * the worker injected (src/background/engine/bridge.ts).
 */
const _default = async (req, res) => {
  const delayMs = req.body?.ms;
  if (typeof delayMs !== "number" || !Number.isFinite(delayMs) || delayMs <= 0 || delayMs > WORKER_TIMED_WAIT_MAX_MS) {
    res.send({
      elapsed: false
    });
    return;
  }
  await new Promise(resolve => setTimeout(resolve, delayMs));
  res.send({
    elapsed: true
  });
};
export default _default;
