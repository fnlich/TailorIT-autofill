var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getIcimsParagraphCheckboxGroup(input) {
  let paragraph = input.closest("p");
  if (!paragraph || !paragraph.closest("form.iCIMS_FormMainStyle")) return null;
  let readCheckboxParagraph = candidate => {
    if (!candidate?.matches("p")) return null;
    let controls = candidate.querySelectorAll("input,select,textarea,button");
    if (1 !== controls.length || !controls[0].matches('input[type="checkbox"]')) return null;
    let checkbox = controls[0];
    if (!checkbox.parentElement?.matches("span.customFieldContainer")
      || checkbox.labels?.length
      || /signature/i.test([checkbox.id, checkbox.name, checkbox.getAttribute("aria-label")].join(" ")))
      return null;
    let optionText = candidate.innerText?.replace(/\s+/g, " ").trim();
    return !optionText || optionText.length > 200 || /[?\uff1f]$/.test(optionText) ? null : { checkbox: checkbox, text: optionText }  // \uff1f = full-width ?
  };
  if (!readCheckboxParagraph(paragraph)) return null;
  let firstParagraph = paragraph;
  for (; readCheckboxParagraph(firstParagraph.previousElementSibling);)
    firstParagraph = firstParagraph.previousElementSibling;
  let questionElement = firstParagraph.previousElementSibling;
  if (!questionElement || questionElement.querySelector("input,select,textarea,button")) return null;
  let questionText = questionElement.innerText?.replace(/\s+/g, " ").trim();
  if (!questionText
    || questionText.length > 500
    || !(/[?\uff1f]\s*\*?$/.test(questionText) || /\b(?:select|choose)\b.*[:\uff1a]\s*\*?$/i.test(questionText)))  // \uff1f = full-width ?; \uff1a = full-width :
    return null;
  let checkboxes = [], options = [];
  for (let sibling = firstParagraph; sibling; sibling = sibling.nextElementSibling) {
    let checkboxItem = readCheckboxParagraph(sibling);
    if (!checkboxItem) break;
    checkboxItem.checkbox.matches(":disabled")
      || !checkboxItem.checkbox.getClientRects().length
      || checkboxItem.checkbox.closest('[hidden], [inert], [aria-hidden="true"]')
      || checkboxItem.checkbox.ownerDocument.defaultView?.getComputedStyle(checkboxItem.checkbox).visibility === "hidden"
      || (checkboxes.push(checkboxItem.checkbox),
        options.push(checkboxItem.text))
  }
  return checkboxes.length > 1 && checkboxes.includes(input)
    ? {
      label: questionText.replace(/\s*\*$/, ""),
      anchor: questionElement,
      inputs: checkboxes,
      options: options
    }
    : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getIcimsParagraphCheckboxGroup",
    () => getIcimsParagraphCheckboxGroup
  )
