// The frame's one site filler (2026-12-08), as the reference kept one for the page's life (contents/shared/
// helper-app.js getAutofillInstance, autofill-instance-lifecycle.js ensureAutofillInstance): a filler remembers what it
// did on its page, and some read that on their next run. UltiPro's second run on its page (the application once the
// resume review is saved) fills only the fields still empty and never uploads the resume again (sites/ultipro/index.ts
// hasCompletedRegularFillRun, preserveCommittedRegularFieldsForCurrentRun).
//
// The driver made a filler anew at every change of the frame's whole address, and UltiPro's own `href="#"` links add a
// bare `#` to it: the next step's filler started over, uploaded the resume again and filled every field again (the
// owner: "In UltiPro, when it is entered to 2nd step(after 1st step), autofill is re-applied for all"). Now a run names
// its application (the worker's application key) and keeps the filler of that application; only a single-page
// application that moved to another application gets a new one, as a reloaded page would.

/** A frame's address without its fragment, which moves the application nowhere. */
export function addressOf(href) {
  const at = typeof href === 'string' ? href.indexOf('#') : -1;
  return at < 0 ? String(href ?? '') : href.slice(0, at);
}

/**
 * `make()` makes a filler, or answers null where none fills the frame. `get()` answers the frame's filler, making it
 * once (the reference's modules call it at any time; it never replaces the filler). `forRun(application, href, busy)`
 * answers the filler of a run on `application` (else the address without its fragment): the one kept, unless it was
 * made for another application and no run goes on (`busy`).
 */
export function createKeeper(make) {
  let filler = null;
  let madeFor = null;
  function get() {
    if (!filler) filler = make() || null;
    return filler;
  }
  function forRun(application, href, busy) {
    const key = typeof application === 'string' && application !== '' ? application : addressOf(href);
    if (filler && madeFor !== null && madeFor !== key) {
      // A run going on keeps its filler, which still belongs to its own application (the driver answers `busy`).
      if (busy) return filler;
      filler = null;
    }
    const kept = get();
    if (kept) madeFor = key;
    return kept;
  }
  return {
    get,
    forRun,
    current: () => filler
  };
}
