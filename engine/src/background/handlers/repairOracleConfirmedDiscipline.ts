import { repairOracleConfirmedDisciplineInMainWorld } from "../oracle-confirmed-discipline";
const _default = async (req, res) => {
  const notApplicableResponse = {
    applicable: false
  };
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  try {
    var hashInput;
    const senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? "");
    const body = req.body;
    const jobPathMatch = senderUrl.pathname.match(/^\/hcmUI\/CandidateExperience\/.*\/job\/([^/]+)\/apply\/section\/[^/]+\/?$/);
    if (senderUrl.protocol !== "https:" || !senderUrl.hostname.endsWith(".oraclecloud.com") || senderUrl.username || senderUrl.password || !jobPathMatch || body?.url !== senderUrl.href || !["prepare", "verify"].includes(body.mode) || !Number.isInteger(tabId) || !Number.isInteger(frameId) || frameId < 0) {
      res.send(notApplicableResponse);
      return;
    }
    const stored = await chrome.storage.local.get(["ORACLE_CONFIRMED_DISCIPLINE_PLANS", "AUTOFILL_INFO_SNAPSHOT"]);
    const storedPlans = stored.ORACLE_CONFIRMED_DISCIPLINE_PLANS;
    if (!Array.isArray(storedPlans)) {
      res.send(notApplicableResponse);
      return;
    }
    const matchingPlans = storedPlans.filter(storedPlan => storedPlan?.origin === senderUrl.origin && storedPlan?.jobId === jobPathMatch[1]);
    if (!matchingPlans.length) {
      res.send(notApplicableResponse);
      return;
    }
    const unverifiedResponse = {
      applicable: true,
      verified: false
    };
    const plan = matchingPlans[0];
    const autofillInfoSnapshot = typeof stored.AUTOFILL_INFO_SNAPSHOT === "string" ? JSON.parse(stored.AUTOFILL_INFO_SNAPSHOT) : stored.AUTOFILL_INFO_SNAPSHOT;
    const profileHash = Array.from(new Uint8Array(await (hashInput = autofillInfoSnapshot?.education, crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(hashInput)))))).map(byte => byte.toString(16).padStart(2, "0")).join("");
    if (matchingPlans.length !== 1 || plan.profileHash !== profileHash || !Number.isFinite(plan.expiresAt) || plan.expiresAt <= Date.now() || plan.expiresAt > Date.now() + 86400000 || !/^[a-f0-9]{64}$/.test(plan.workHash) || !Array.isArray(plan.rows) || !plan.rows.length || plan.rows.length > 20 || plan.rows.some(row => !/^[a-f0-9]{64}$/.test(row?.fingerprint) || typeof row?.category !== "string" || !row.category.trim() || row.category.length > 200) || new Set(plan.rows.map(planRow => planRow.fingerprint)).size !== plan.rows.length || body.mode === "verify" && (!Number.isInteger(body.row) || body.row < 0 || body.row >= plan.rows.length)) {
      res.send(unverifiedResponse);
      return;
    }
    const scriptArgs = body.mode === "prepare" ? [senderUrl.href, plan, body.mode] : [senderUrl.href, plan, body.mode, body.row];
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: repairOracleConfirmedDisciplineInMainWorld,
      args: scriptArgs
    });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? unverifiedResponse);
  } catch {
    res.send({
      applicable: true,
      verified: false
    });
  }
};
export default _default;
