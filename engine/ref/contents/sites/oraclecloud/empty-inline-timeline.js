var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "recoverOracleEmptyInlineTimeline",
    () => recoverOracleEmptyInlineTimeline
  );
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation");
async function recoverOracleEmptyInlineTimeline(recoveryCount = 0) {
  if (!document.querySelector(".apply-flow-block--work-and-education-timeline")) return;
  if (recoveryCount >= 50) throw Error("Oracle empty timeline cleanup exceeded its bounded record count");
  let isVisible = element => {
      let rect = element.getBoundingClientRect();
      return element.isConnected
        && rect.width > 0
        && rect.height > 0
        && element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
    },
    emptyEditors = Array.from(document.querySelectorAll("timeline-form-inline"))
      .filter(editor => isVisible(editor) && !editor.querySelector("input, textarea, select") && editor.querySelector("button.cancel-btn"));
  if (!emptyEditors.length) {
    let educationCards = Array.from(document.querySelectorAll(".beautiful-timeline-item"))
      .filter(card => isVisible(card)
        && Array.from(card.classList)
          .some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
    if (!educationCards.length) return;
    let draftPageUrl = location.href,
      inspection = await (0, _messaging.sendToBackground)({
        name: "recoverOracleEmptyInlineTimeline",
        body: { url: draftPageUrl, mode: "inspect" }
      });
    if ((0, _cancellation.checkpoint)(),
      !inspection?.cardClass || !/^beautiful-timeline-item--educations__\d+$/.test(inspection.cardClass))
      return;
    let ownerCards = educationCards.filter(card => card.classList.contains(inspection.cardClass));
    if (1 !== ownerCards.length || location.href !== draftPageUrl) throw Error("Oracle empty draft owner changed");
    (0, _cancellation.checkpoint)();
    let draftRecovery = await (0, _messaging.sendToBackground)({
      name: "recoverOracleEmptyInlineTimeline",
      body: { url: draftPageUrl, mode: "remove-empty", cardClass: inspection.cardClass }
    });
    if ((0, _cancellation.checkpoint)(),
      console.debug("[OracleCloud][Flow] timeline:empty-inline-recovery", {
        phase: "closed-draft",
        attempted: draftRecovery?.attempted === true,
        recovered: draftRecovery?.recovered === true
      }),
      draftRecovery?.recovered !== true)
      throw Error("Oracle empty timeline draft recovery could not be verified");
    return recoverOracleEmptyInlineTimeline(recoveryCount + 1)
  }
  if (1 !== emptyEditors.length) return;
  let emptyEditor = emptyEditors[0], editorPageUrl = location.href;
  if (await new Promise(resolve => setTimeout(resolve, 500)),
    (0, _cancellation.checkpoint)(),
    !emptyEditor.isConnected || location.href !== editorPageUrl || emptyEditor.querySelector("input, textarea, select"))
    return;
  let editorRecovery = await (0, _messaging.sendToBackground)({ name: "recoverOracleEmptyInlineTimeline", body: { url: editorPageUrl } });
  if ((0, _cancellation.checkpoint)(),
    editorRecovery?.attempted
      && console.debug(
        "[OracleCloud][Flow] timeline:empty-inline-recovery",
        { recovered: true === editorRecovery.recovered }
      ),
    editorRecovery?.recovered !== true)
    throw Error("Oracle empty timeline editor recovery could not be verified");
  return recoverOracleEmptyInlineTimeline(recoveryCount + 1)
}
