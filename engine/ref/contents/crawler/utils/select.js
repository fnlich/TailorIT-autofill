var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fuzzyFindBest", () => fuzzyFindBest),
  parcelHelpers.export(exports, "findMatchOption", () => findMatchOption);
var _choiceMatch = require("~contents/methods/choice-match");
function levenshteinDistance(source, target) {
  if (0 === source.length) return target.length;
  if (0 === target.length) return source.length;
  let matrix = [];
  for (let rowIndex = 0; rowIndex <= target.length; rowIndex++) matrix[rowIndex] = [rowIndex];
  for (let colIndex = 0; colIndex <= source.length; colIndex++) matrix[0][colIndex] = colIndex;
  for (let i = 1; i <= target.length; i++)
    for (let j = 1; j <= source.length; j++)
      target.charAt(i - 1) === source.charAt(j - 1)
        ? matrix[i][j] = matrix[i - 1][j - 1]
        : matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
  return matrix[target.length][source.length]
}
function fuzzyFindBest(searchText, options, fuzzyOptions = {}) {
  if (!searchText || 0 === options.length) return null;
  let{
      caseSensitive: caseSensitive = false,
      threshold: threshold = 1,
      normalize: normalize = text => text.trim()
    } = fuzzyOptions,
    normalizedSearch = normalize(searchText);
  caseSensitive || (normalizedSearch = normalizedSearch.toLowerCase());
  let bestResult = null, hasTie = false;
  return options.forEach((option, index) => {
    let optionText = normalize(option?.textContent ?? "");
    if (caseSensitive || (optionText = optionText.toLowerCase()),
      !optionText || !normalizedSearch) return;
    let distance = levenshteinDistance(normalizedSearch, optionText),
      maxLength = Math.max(normalizedSearch.length, optionText.length),
      similarity = 0 === maxLength ? 1 : (maxLength - distance) / maxLength;
    bestResult && similarity >= threshold && similarity === bestResult.similarity && (hasTie = true),
      similarity >= threshold
        && (!bestResult || similarity > bestResult.similarity)
        && (hasTie = false,
          bestResult = { bestMatch: option, similarity: similarity, distance: distance, index: index })
  }),
    hasTie ? null : bestResult?.bestMatch ?? null
}
function findMatchOption(options, targetText = "") {
  return (0, _choiceMatch.findExactChoice)(options, targetText, option => option.textContent) ?? null
}
