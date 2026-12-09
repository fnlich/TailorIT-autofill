import { findExactChoice } from "../../methods/choice-match";
function levenshteinDistance(source, target) {
  if (source.length === 0) return target.length;
  if (target.length === 0) return source.length;
  const matrix = [];
  for (let rowIndex = 0; rowIndex <= target.length; rowIndex++) matrix[rowIndex] = [rowIndex];
  for (let colIndex = 0; colIndex <= source.length; colIndex++) matrix[0][colIndex] = colIndex;
  for (let i = 1; i <= target.length; i++) for (let j = 1; j <= source.length; j++) if (target.charAt(i - 1) === source.charAt(j - 1)) matrix[i][j] = matrix[i - 1][j - 1];else matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
  return matrix[target.length][source.length];
}
export function fuzzyFindBest(searchText, options, fuzzyOptions = {}) {
  if (!searchText || options.length === 0) return null;
  const {
    caseSensitive = false,
    threshold = 1,
    normalize = text => text.trim()
  } = (fuzzyOptions as any);
  let normalizedSearch = normalize(searchText);
  if (!caseSensitive) normalizedSearch = normalizedSearch.toLowerCase();
  let bestResult = null;
  let hasTie = false;
  options.forEach((option, index) => {
    let optionText = normalize(option?.textContent ?? "");
    if (!caseSensitive) optionText = optionText.toLowerCase();
    if (!optionText || !normalizedSearch) return;
    const distance = levenshteinDistance(normalizedSearch, optionText);
    const maxLength = Math.max(normalizedSearch.length, optionText.length);
    const similarity = maxLength === 0 ? 1 : (maxLength - distance) / maxLength;
    if (bestResult && similarity >= threshold && similarity === bestResult.similarity) hasTie = true;
    if (similarity >= threshold && (!bestResult || similarity > bestResult.similarity)) {
      hasTie = false;
      bestResult = {
        bestMatch: option,
        similarity,
        distance,
        index
      };
    }
  });
  return hasTie ? null : bestResult?.bestMatch ?? null;
}
export function findMatchOption(options, targetText = "") {
  return findExactChoice(options, targetText, option => option.textContent) ?? null;
}
