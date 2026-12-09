export function getIcimsParagraphCheckboxGroup(input) {
  const paragraph = input.closest("p");
  if (!paragraph || !paragraph.closest("form.iCIMS_FormMainStyle")) return null;
  const readCheckboxParagraph = candidate => {
    if (!candidate?.matches("p")) return null;
    const controls = candidate.querySelectorAll("input,select,textarea,button");
    if (controls.length !== 1 || !controls[0].matches('input[type="checkbox"]')) return null;
    const checkbox = controls[0];
    if (!checkbox.parentElement?.matches("span.customFieldContainer") || checkbox.labels?.length || /signature/i.test([checkbox.id, checkbox.name, checkbox.getAttribute("aria-label")].join(" "))) return null;
    const optionText = candidate.innerText?.replace(/\s+/g, " ").trim();
    return !optionText || optionText.length > 200 || /[?\uff1f]$/.test(optionText) ? null : {
      checkbox,
      text: optionText
    }; // \uff1f = full-width ?
  };
  if (!readCheckboxParagraph(paragraph)) return null;
  let firstParagraph = paragraph;
  while (readCheckboxParagraph(firstParagraph.previousElementSibling)) firstParagraph = firstParagraph.previousElementSibling;
  const questionElement = firstParagraph.previousElementSibling;
  if (!questionElement || questionElement.querySelector("input,select,textarea,button")) return null;
  const questionText = questionElement.innerText?.replace(/\s+/g, " ").trim();
  if (!questionText || questionText.length > 500 || !(/[?\uff1f]\s*\*?$/.test(questionText) || /\b(?:select|choose)\b.*[:\uff1a]\s*\*?$/i.test(questionText)))
    // \uff1f = full-width ?; \uff1a = full-width :
    return null;
  const checkboxes = [];
  const options = [];
  for (let sibling = firstParagraph; sibling; sibling = sibling.nextElementSibling) {
    const checkboxItem = readCheckboxParagraph(sibling);
    if (!checkboxItem) break;
    if (!(checkboxItem.checkbox.matches(":disabled") || !checkboxItem.checkbox.getClientRects().length || checkboxItem.checkbox.closest('[hidden], [inert], [aria-hidden="true"]') || checkboxItem.checkbox.ownerDocument.defaultView?.getComputedStyle(checkboxItem.checkbox).visibility === "hidden")) {
      checkboxes.push(checkboxItem.checkbox);
      options.push(checkboxItem.text);
    }
  }
  return checkboxes.length > 1 && checkboxes.includes(input) ? {
    label: questionText.replace(/\s*\*$/, ""),
    anchor: questionElement,
    inputs: checkboxes,
    options
  } : null;
}
