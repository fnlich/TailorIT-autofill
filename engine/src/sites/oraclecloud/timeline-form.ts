function isElementVisible(element) {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return element.isConnected && rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}
export function getOracleActiveTimelineEditor(timelineKind) {
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return {
    present: false,
    scope: null
  };
  const editorCandidates = Array.from(document.querySelectorAll("timeline-form-inline, timeline-form-builder.timeline-form-dialog__content, .profile-item-content--form")).filter(candidate => isElementVisible(candidate) && !!candidate.querySelector("input, textarea, select, .save-btn, .cancel-btn"));
  const inputsByEditor = new Map(editorCandidates.map(editor => [editor, Array.from(editor.querySelectorAll("input, textarea, select"))]));
  const outermostEditors = editorCandidates.filter(editor => !editorCandidates.some(otherEditor => {
    if (otherEditor === editor || !otherEditor.contains(editor)) return false;
    const editorInputs = inputsByEditor.get(editor);
    const otherInputs = inputsByEditor.get(otherEditor);
    return editorInputs.length > 0 && editorInputs.length === otherInputs.length && editorInputs.every(input => otherInputs.includes(input));
  }));
  const matchingEditors = outermostEditors.filter(editor => {
    const labelTexts = new Set(Array.from(editor.querySelectorAll(".input-row__label")).map(label => label.textContent?.replace(/\*/g, "").trim().toLowerCase()));
    const hasEmployerName = !!editor.querySelector('[name="employerName"]') || labelTexts.has("employer name");
    const hasJobTitle = !!editor.querySelector('[name="jobTitle"]') || labelTexts.has("job title");
    const hasSchool = !!editor.querySelector('[name="educator"], [name="educationalEstablishment"], [name="schoolName"], [name="awardingBody"]') || ["school", "school name", "school or university", "university", "university name", "institution", "educator", "college", "educational establishment", "awarding body"].some(schoolLabel => labelTexts.has(schoolLabel));
    const hasDegree = !!editor.querySelector('[name="degree"], [name="major"]') || ["degree", "degree type", "major", "field of study"].some(degreeLabel => labelTexts.has(degreeLabel));
    const isExperienceForm = hasEmployerName || hasJobTitle;
    const isEducationForm = hasSchool || hasDegree;
    return timelineKind === "experience" ? hasEmployerName && hasJobTitle && !isEducationForm : hasSchool && hasDegree && !isExperienceForm;
  });
  return {
    present: editorCandidates.length > 0,
    scope: outermostEditors.length === 1 && matchingEditors.length === 1 ? matchingEditors[0] : null
  };
}
