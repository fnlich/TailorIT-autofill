import { getCatsoneProfileSocialMedia, isCatsoneSocialMediaLabel } from "./social-media";
import { isCatsoneCallTimeLabel, isCatsonePhoneNumberAnswer } from "./call-time";
import { STATE_LABELS, COUNTRY_LABELS } from "../../constants/sites/catsone";
function normalizeLabel(label) {
  return label.toLowerCase().replace(/[^a-z]+/g, " ").trim();
}
function toTrimmedOrNull(value) {
  const trimmed = value?.trim();
  return trimmed || null;
}
export function formatAnswer(answer, autofillInfo) {
  const socialMedia = getCatsoneProfileSocialMedia(autofillInfo);
  const state = toTrimmedOrNull(answer.state);
  const country = toTrimmedOrNull(answer.country);
  if (answer.regular) Object.keys(answer.regular).forEach(label => {
    const normalizedLabel = normalizeLabel(label);
    if (isCatsoneSocialMediaLabel(label) && autofillInfo !== undefined) answer.regular[label] = socialMedia ?? "";
    if (isCatsoneCallTimeLabel(label) && isCatsonePhoneNumberAnswer(answer.regular[label])) answer.regular[label] = "";
    if (state && STATE_LABELS.has(normalizedLabel)) answer.regular[label] = state;
    if (country && COUNTRY_LABELS.has(normalizedLabel)) answer.regular[label] = country;
  });
  return answer;
}
