var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _coverLetter = require("~contents/methods/cover-letter");
function formatAnswer(answer, coverLetter) {
  let updatedAnswer = (0, _coverLetter.applyCoverLetterTextToAnswer)(
      answer,
      coverLetter,
      ["Cover letter", "Cover Letter"]
    ),
    coverLetterText = (0, _coverLetter.formatCoverLetterMarkdownAsText)(coverLetter?.markdown);
  if (!coverLetterText) return updatedAnswer;
  let regularAnswers = { ...updatedAnswer.regular ?? {} };
  return regularAnswers["Cover letter"]
    || regularAnswers["Cover Letter"]
    || (regularAnswers["Cover letter"] = coverLetterText),
    { ...updatedAnswer, regular: regularAnswers }
}
