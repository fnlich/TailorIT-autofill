var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "repairOracleConfirmedDisciplines",
    () => repairOracleConfirmedDisciplines
  );
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _operations = require("./operations");
async function repairOracleConfirmedDisciplines() {
  if (!document.querySelector(".apply-flow-block--work-and-education-timeline")) return;
  let startUrl = location.href;
  for (let attempt = 0; attempt <= 20; attempt++) {
    (0, _cancellation.checkpoint)();
    let prepareResponse = await (0, _messaging.sendToBackground)({
      name: "repairOracleConfirmedDiscipline",
      body: { url: startUrl, mode: "prepare" }
    });
    if (!prepareResponse?.applicable) return;
    if (!prepareResponse.verified || location.href !== startUrl)
      throw Error("Oracle confirmed discipline record could not be verified");
    if (prepareResponse.complete) return;
    if (!Number.isInteger(prepareResponse.row) || "string" != typeof prepareResponse.category)
      throw Error("Oracle confirmed discipline target missing");
    let educationLevelInputs = [];
    for (let waitAttempt = 0; waitAttempt < 30; waitAttempt++) {
      if ((0, _cancellation.checkpoint)(), location.href !== startUrl)
        throw Error("Oracle confirmed discipline route changed");
      if ((educationLevelInputs = Array.from(document.querySelectorAll('timeline-form-inline input[role="combobox"]'))
        .filter(input => input.isConnected
          && input.checkVisibility?.() !== false
          && ("educationLevel" === input.name || "educationLevel" === input.id))).length)
        break;
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    if (1 !== educationLevelInputs.length
      || !await (0, _operations.fillSelectField)(
        educationLevelInputs[0],
        prepareResponse.category,
        "Education Level"
      ))
      throw Error("Oracle confirmed discipline selection unavailable");
    (0, _cancellation.checkpoint)();
    let verifyResponse = await (0, _messaging.sendToBackground)({
      name: "repairOracleConfirmedDiscipline",
      body: { url: startUrl, mode: "verify", row: prepareResponse.row }
    });
    if (!verifyResponse?.verified || location.href !== startUrl)
      throw Error("Oracle confirmed discipline changed other record fields");
    if (!await (0, _operations.saveEducation)())
      throw Error("Oracle confirmed discipline Save could not be verified");
    console.debug(
      "[OracleCloud][Flow] education:confirmed-discipline",
      { row: prepareResponse.row, saved: true }
    )
  }
  throw Error("Oracle confirmed discipline repair did not settle")
}
