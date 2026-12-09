export function readRipplingGooglePlacesReadinessInMainWorld() {
  try {
    const globalScope = globalThis;
    return {
      ready: typeof globalScope.google?.maps?.places?.AutocompleteService === "function"
    };
  } catch {
    return {
      ready: false
    };
  }
}
