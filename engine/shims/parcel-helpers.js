// Stands in for @parcel/transformer-js/src/esmodule-helpers.js, which every vendored module (engine/ref) requires:
// Parcel's CommonJS output names its exports through these four helpers. Same behaviour as Parcel's, except that the
// getters are configurable (nothing redefines them; a frozen getter only made a mistake harder to see).
exports.defineInteropFlag = function defineInteropFlag(target) {
  Object.defineProperty(target, '__esModule', { value: true });
};
exports.export = function exportGetter(target, name, get) {
  Object.defineProperty(target, name, { enumerable: true, configurable: true, get });
};
exports.interopDefault = function interopDefault(value) {
  return value && value.__esModule ? value : { default: value };
};
exports.exportAll = function exportAll(source, target) {
  Object.keys(source).forEach((key) => {
    if (key === 'default' || key === '__esModule' || Object.prototype.hasOwnProperty.call(target, key)) return;
    Object.defineProperty(target, key, { enumerable: true, get: () => source[key] });
  });
  return target;
};
