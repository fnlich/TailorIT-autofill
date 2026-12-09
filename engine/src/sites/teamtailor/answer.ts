import { applyCoverLetterTextToAnswer, formatCoverLetterMarkdownAsText } from "../../fill/methods/cover-letter";
export function formatAnswer(answer, coverLetter?) {
  const updatedAnswer = applyCoverLetterTextToAnswer(answer, coverLetter, ["Cover letter", "Cover Letter"]);
  const coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
  if (!coverLetterText) return updatedAnswer;
  const regularAnswers = {
    ...(updatedAnswer.regular ?? {})
  };
  if (!(regularAnswers["Cover letter"] || regularAnswers["Cover Letter"])) regularAnswers["Cover letter"] = coverLetterText;
  return {
    ...updatedAnswer,
    regular: regularAnswers
  };
}
