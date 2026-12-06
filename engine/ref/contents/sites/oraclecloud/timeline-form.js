var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isElementVisible(element) {
  let rect = element.getBoundingClientRect(),
    style = window.getComputedStyle(element);
  return element.isConnected
    && rect.width > 0
    && rect.height > 0
    && "none" !== style.display
    && "hidden" !== style.visibility
    && "0" !== style.opacity
}
function getOracleActiveTimelineEditor(timelineKind) {
  if ("undefined" == typeof document || "function" != typeof document.querySelectorAll)
    return { present: false, scope: null };
  let editorCandidates = Array.from(document.querySelectorAll("timeline-form-inline, timeline-form-builder.timeline-form-dialog__content, .profile-item-content--form"))
      .filter(candidate => isElementVisible(candidate) && !!candidate.querySelector("input, textarea, select, .save-btn, .cancel-btn")),
    inputsByEditor = new Map(editorCandidates.map(editor => [editor, Array.from(editor.querySelectorAll("input, textarea, select"))])),
    outermostEditors = editorCandidates.filter(editor => !editorCandidates.some(otherEditor => {
      if (otherEditor === editor || !otherEditor.contains(editor)) return false;
      let editorInputs = inputsByEditor.get(editor),
        otherInputs = inputsByEditor.get(otherEditor);
      return editorInputs.length > 0
        && editorInputs.length === otherInputs.length
        && editorInputs.every(input => otherInputs.includes(input))
    })),
    matchingEditors = outermostEditors.filter(editor => {
      let labelTexts = new Set(Array.from(editor.querySelectorAll(".input-row__label"))
          .map(label => label.textContent?.replace(/\*/g, "").trim().toLowerCase())),
        hasEmployerName = !!editor.querySelector('[name="employerName"]') || labelTexts.has("employer name"),
        hasJobTitle = !!editor.querySelector('[name="jobTitle"]') || labelTexts.has("job title"),
        hasSchool = !!editor.querySelector('[name="educator"], [name="educationalEstablishment"], [name="schoolName"], [name="awardingBody"]')
          || [
            "school", "school name", "school or university", "university", "university name", "institution",
            "educator", "college", "educational establishment", "awarding body"
          ].some(schoolLabel => labelTexts.has(schoolLabel)),
        hasDegree = !!editor.querySelector('[name="degree"], [name="major"]')
          || ["degree", "degree type", "major", "field of study"].some(degreeLabel => labelTexts.has(degreeLabel)),
        isExperienceForm = hasEmployerName || hasJobTitle,
        isEducationForm = hasSchool || hasDegree;
      return "experience" === timelineKind
        ? hasEmployerName && hasJobTitle && !isEducationForm
        : hasSchool && hasDegree && !isExperienceForm
    });
  return {
    present: editorCandidates.length > 0,
    scope: 1 === outermostEditors.length && 1 === matchingEditors.length ? matchingEditors[0] : null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleActiveTimelineEditor",
    () => getOracleActiveTimelineEditor
  )
