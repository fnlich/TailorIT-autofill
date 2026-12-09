import { sendToBackground } from "../../platform/messaging";
import { checkpoint } from "../../fill/methods/cancellation";
export async function recoverOracleEmptyInlineTimeline(recoveryCount = 0) {
  if (!document.querySelector(".apply-flow-block--work-and-education-timeline")) return;
  if (recoveryCount >= 50) throw Error("Oracle empty timeline cleanup exceeded its bounded record count");
  const isVisible = element => {
    const rect = element.getBoundingClientRect();
    return element.isConnected && rect.width > 0 && rect.height > 0 && element.checkVisibility?.({
      checkOpacity: true,
      checkVisibilityCSS: true
    }) !== false;
  };
  const emptyEditors = Array.from(document.querySelectorAll("timeline-form-inline")).filter(editor => isVisible(editor) && !editor.querySelector("input, textarea, select") && editor.querySelector("button.cancel-btn"));
  if (!emptyEditors.length) {
    const educationCards = Array.from(document.querySelectorAll(".beautiful-timeline-item")).filter(card => isVisible(card) && Array.from(card.classList).some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
    if (!educationCards.length) return;
    const draftPageUrl = location.href;
    const inspection = await sendToBackground({
      name: "recoverOracleEmptyInlineTimeline",
      body: {
        url: draftPageUrl,
        mode: "inspect"
      }
    });
    checkpoint();
    if (!inspection?.cardClass || !/^beautiful-timeline-item--educations__\d+$/.test(inspection.cardClass)) return;
    const ownerCards = educationCards.filter(card => card.classList.contains(inspection.cardClass));
    if (ownerCards.length !== 1 || location.href !== draftPageUrl) throw Error("Oracle empty draft owner changed");
    checkpoint();
    const draftRecovery = await sendToBackground({
      name: "recoverOracleEmptyInlineTimeline",
      body: {
        url: draftPageUrl,
        mode: "remove-empty",
        cardClass: inspection.cardClass
      }
    });
    checkpoint();
    console.debug("[OracleCloud][Flow] timeline:empty-inline-recovery", {
      phase: "closed-draft",
      attempted: draftRecovery?.attempted === true,
      recovered: draftRecovery?.recovered === true
    });
    if (draftRecovery?.recovered !== true) throw Error("Oracle empty timeline draft recovery could not be verified");
    return recoverOracleEmptyInlineTimeline(recoveryCount + 1);
  }
  if (emptyEditors.length !== 1) return;
  const emptyEditor = emptyEditors[0];
  const editorPageUrl = location.href;
  await new Promise(resolve => setTimeout(resolve, 500));
  checkpoint();
  if (!emptyEditor.isConnected || location.href !== editorPageUrl || emptyEditor.querySelector("input, textarea, select")) return;
  const editorRecovery = await sendToBackground({
    name: "recoverOracleEmptyInlineTimeline",
    body: {
      url: editorPageUrl
    }
  });
  checkpoint();
  if (editorRecovery?.attempted) console.debug("[OracleCloud][Flow] timeline:empty-inline-recovery", {
    recovered: editorRecovery.recovered === true
  });
  if (editorRecovery?.recovered !== true) throw Error("Oracle empty timeline editor recovery could not be verified");
  return recoverOracleEmptyInlineTimeline(recoveryCount + 1);
}
