import { BREEZY_POLYGLOT_PHRASES } from "../../constants/sites/breezy";
export { BREEZY_POLYGLOT_PHRASES };
const normalizePhrase = text => text.replace(/\s+/g, " ").trim().toLowerCase();
const canonicalLabelByPhrase = new Map();
for (const [canonicalLabel, translations] of Object.entries(BREEZY_POLYGLOT_PHRASES)) for (const translation of (canonicalLabelByPhrase.set(normalizePhrase(canonicalLabel), canonicalLabel), translations)) canonicalLabelByPhrase.set(normalizePhrase(translation), canonicalLabel);
export function canonicalizeBreezyLabel(label) {
  return canonicalLabelByPhrase.get(normalizePhrase(label)) ?? label;
}
export function matchesBreezyLabel(label, canonicalLabel) {
  return canonicalizeBreezyLabel(label) === canonicalLabel || normalizePhrase(label) === normalizePhrase(canonicalLabel);
}
export function buildBreezyPolyglotXpathTextCondition(canonicalLabel, buildCondition) {
  const phrases = [canonicalLabel, ...(BREEZY_POLYGLOT_PHRASES[canonicalLabel] ?? [])];
  return phrases.map(buildCondition).join(" or ");
}
