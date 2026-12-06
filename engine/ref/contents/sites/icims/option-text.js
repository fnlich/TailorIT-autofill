var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeIcimsOptionText(text) {
  return (text || "")
    .replace(/&#(x[\da-f]+|\d+);/gi, (entity, numericCode) => {
      let codePoint = "x" === numericCode[0].toLowerCase() ? parseInt(numericCode.slice(1), 16) : parseInt(numericCode, 10);
      return codePoint > 0 && codePoint <= 1114111 && !(codePoint >= 55296 && codePoint <= 57343) ? String.fromCodePoint(codePoint) : entity
    })
    .replace(
      /&(apos|quot|nbsp|amp);/gi,
      (namedEntity, entityName) => ({ apos: "'", quot: '"', nbsp: " ", amp: "&" })[entityName.toLowerCase()]
    )
    .replace(
      /[\u2019\u2018]/g,
      "'"
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeIcimsOptionText", () => normalizeIcimsOptionText)
