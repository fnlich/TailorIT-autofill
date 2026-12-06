var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readRipplingGooglePlacesReadinessInMainWorld() {
  try {
    let globalScope = globalThis;
    return {
      ready: "function" == typeof globalScope.google?.maps?.places?.AutocompleteService
    }
  } catch {
    return { ready: false }
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readRipplingGooglePlacesReadinessInMainWorld",
    () => readRipplingGooglePlacesReadinessInMainWorld
  )
