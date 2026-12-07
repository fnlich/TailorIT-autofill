// 2026-12-06 (the owner, from Chrome's Errors page: "No matching field for label", "[Autofill][Target] unmatched",
// "Failed to fill Phone"...): the production engine's `console`. The reference's fillers write their diagnostics (about
// 660 of them: a label with no answer, a button not found, a field that did not take its value) to the console as
// warnings and errors, which Chrome lists on the extension's Errors page as if the extension were broken, and which name
// the page's labels and, at times, the values filled, on the page's own console. The extension logs nothing a page or
// a profile supplied (src/shared/log.ts); its engine says nothing either. What a run did is in its report, from the
// filler's own snapshot. engine/build.mjs injects this for every free `console` in both bundles in a production build;
// a dev build (`wxt dev`, `npm run engine:build -- --dev`) keeps the real one.
const real = globalThis.console;
const silent = () => undefined;

// Every method answers and does nothing; anything else (a property a module reads) is the real console's.
const quiet = new Proxy(real, {
  get(target, key) {
    const value = Reflect.get(target, key);
    return typeof value === 'function' ? silent : value;
  },
  set() {
    // A module that swaps a console method swaps it on its own console, not on the page's.
    return true;
  },
});

export { quiet as console };
