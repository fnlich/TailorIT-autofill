export function isRecruiteeSalaryLabel(label) {
  return /\b(?:salary|compensation|hourly\s+rate|pay\s+rate|rate\s+expectations?)\b/i.test(label);
}
export function isRecruiteeHourlyRateLabel(label) {
  return /\b(?:hourly|per\s+hour|hour\s+rate)\b/i.test(label);
}
export function getRecruiteeSalaryDescription(label) {
  if (isRecruiteeSalaryLabel(label)) return isRecruiteeHourlyRateLabel(label) ? "Return the candidate's hourly rate expectations as plain text, never JSON. Do not return annual or monthly salary. If only annual or monthly expectations are available, leave blank; do not invent working hours or convert units." : "Return the candidate's salary expectations as plain text, never a JSON object or serialized JSON. Preserve the currency and pay period requested by this question.";
}
export function normalizeRecruiteeSalaryAnswer(label, answer) {
  if (!isRecruiteeSalaryLabel(label)) return answer;
  const candidateAnswer = Array.isArray(answer) ? answer.find(item => item != null && String(item).trim() !== "") : answer;
  if (candidateAnswer == null || typeof candidateAnswer !== "string" && typeof candidateAnswer !== "number") return "";
  const answerText = String(candidateAnswer).trim();
  return /^(?:\{|\[)/.test(answerText) || isRecruiteeHourlyRateLabel(label) && /\b(?:annual(?:ly)?|year(?:ly)?|annum|monthly|month)\b|\/\s*(?:yr|mo)\b/i.test(answerText) ? "" : candidateAnswer;
}
