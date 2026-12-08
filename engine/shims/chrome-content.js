// The `chrome` the reference's page code sees (engine/build.mjs injects it into engine/dist/content.js only).
//
// 2026-12-08 (the owner, from Chrome's Errors page: "Uncaught Error: Extension context invalidated.", engine.js, on
// Rippling's and Greenhouse's applications): a page outlives the extension that filled it (reloaded, updated, removed).
// The engine's code stays in the page, and the listeners the reference left there (the page's own Submit, its fields,
// its storage watchers) still call Chrome's extension APIs, each of which now throws. Through this `chrome` such a call
// does nothing and answers undefined, and a promise it answered never settles: nothing is left to hear it. While the
// extension is there every call is Chrome's own, its answers and its errors unchanged.
const wrapped = new WeakMap();
const unwrapped = new WeakMap();
const silence = new Promise(() => {});

/** Whether this frame's extension is gone: its id is read only while it is there. */
function gone() {
  try {
    return !globalThis.chrome?.runtime?.id;
  } catch {
    return true;
  }
}

/** A promise an API answered: its rejection is dropped (never settles) once the extension is gone. */
function settled(answer) {
  if (!answer || typeof answer.then !== 'function') return answer;
  return answer.then(undefined, (error) => (gone() ? silence : Promise.reject(error)));
}

/** `value` read through the guard. A stand-in is the proxy's target (an empty object or function), never Chrome's own
 *  object, so no invariant of Chrome's properties binds what the guard answers. */
function guard(value) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value;
  const known = wrapped.get(value);
  if (known) return known;
  const stand = typeof value === 'function' ? () => {} : {};
  const proxy = new Proxy(stand, {
    get(_target, key) {
      let found;
      try {
        found = Reflect.get(value, key, value);
      } catch (error) {
        if (gone()) return undefined;
        throw error;
      }
      return guard(found);
    },
    has(_target, key) {
      return key in value;
    },
    apply(_target, self, args) {
      if (gone()) return undefined;
      try {
        return settled(Reflect.apply(value, unwrapped.get(self) ?? self, args));
      } catch (error) {
        if (gone()) return undefined;
        throw error;
      }
    },
  });
  wrapped.set(value, proxy);
  unwrapped.set(proxy, value);
  return proxy;
}

/** The namespace itself is read from the frame each time, so a test that sets its own `chrome` later is seen. */
export const chrome = new Proxy({}, {
  get(_target, key) {
    let real;
    try {
      real = globalThis.chrome;
    } catch {
      return undefined;
    }
    if (real === null || real === undefined) return undefined;
    let found;
    try {
      found = real[key];
    } catch (error) {
      if (gone()) return undefined;
      throw error;
    }
    return guard(found);
  },
  has(_target, key) {
    const real = globalThis.chrome;
    return real !== null && real !== undefined && key in real;
  },
});
