require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleConfirmedDiscipline = require("~background/oracle-confirmed-discipline");
let _default = async(req, res) => {
  let notApplicableResponse = { applicable: false },
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0;
  try {
    var hashInput;
    let senderUrl = new URL(req.sender.url ?? req.sender.tab?.url ?? ""),
      body = req.body,
      jobPathMatch = senderUrl.pathname.match(/^\/hcmUI\/CandidateExperience\/.*\/job\/([^/]+)\/apply\/section\/[^/]+\/?$/);
    if ("https:" !== senderUrl.protocol
      || !senderUrl.hostname.endsWith(".oraclecloud.com")
      || senderUrl.username
      || senderUrl.password
      || !jobPathMatch
      || body?.url !== senderUrl.href
      || !["prepare", "verify"].includes(body.mode)
      || !Number.isInteger(tabId)
      || !Number.isInteger(frameId)
      || frameId < 0) {
      res.send(notApplicableResponse);
      return
    }
    let stored = await chrome.storage.local.get(["ORACLE_CONFIRMED_DISCIPLINE_PLANS", "AUTOFILL_INFO_SNAPSHOT"]),
      storedPlans = stored.ORACLE_CONFIRMED_DISCIPLINE_PLANS;
    if (!Array.isArray(storedPlans)) {
      res.send(notApplicableResponse);
      return
    }
    let matchingPlans = storedPlans.filter(storedPlan => storedPlan?.origin === senderUrl.origin && storedPlan?.jobId === jobPathMatch[1]);
    if (!matchingPlans.length) {
      res.send(notApplicableResponse);
      return
    }
    let unverifiedResponse = { applicable: true, verified: false },
      plan = matchingPlans[0],
      autofillInfoSnapshot = "string" == typeof stored.AUTOFILL_INFO_SNAPSHOT
        ? JSON.parse(stored.AUTOFILL_INFO_SNAPSHOT)
        : stored.AUTOFILL_INFO_SNAPSHOT,
      profileHash = Array
        .from(new Uint8Array(await (hashInput = autofillInfoSnapshot?.education,
          crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(hashInput))))))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
    if (1 !== matchingPlans.length
      || plan.profileHash !== profileHash
      || !Number.isFinite(plan.expiresAt)
      || plan.expiresAt <= Date.now()
      || plan.expiresAt > Date.now() + 864e5
      || !/^[a-f0-9]{64}$/.test(plan.workHash)
      || !Array.isArray(plan.rows)
      || !plan.rows.length
      || plan.rows.length > 20
      || plan.rows.some(row => !/^[a-f0-9]{64}$/.test(row?.fingerprint)
        || "string" != typeof row?.category
        || !row.category.trim()
        || row.category.length > 200)
      || new Set(plan.rows.map(planRow => planRow.fingerprint)).size !== plan.rows.length
      || "verify" === body.mode && (!Number.isInteger(body.row) || body.row < 0 || body.row >= plan.rows.length)) {
      res.send(unverifiedResponse);
      return
    }
    let scriptArgs = "prepare" === body.mode ? [senderUrl.href, plan, body.mode] : [senderUrl.href, plan, body.mode, body.row],
      injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        world: "MAIN",
        func: _oracleConfirmedDiscipline.repairOracleConfirmedDisciplineInMainWorld,
        args: scriptArgs
      });
    res.send(injectionResults.find(injectionResult => injectionResult.frameId === frameId)?.result ?? unverifiedResponse)
  } catch {
    res.send({ applicable: true, verified: false })
  }
};
exports.default = _default
