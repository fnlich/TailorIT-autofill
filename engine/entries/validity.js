// 2026-12-08 (the owner, from Chrome's Errors page: "Pattern attribute value [a-zA-Z0-9.#$%&'*+\/=?^_`{|}~-]+@... is
// not a valid regular expression: Uncaught SyntaxError: Failed to execute 'checkValidity' on 'HTMLInputElement' ...
// Invalid character in character class", engine.js fillInputTextField, on Lever's application): a page's own `pattern`
// that Chrome cannot compile. Chrome compiles a pattern with the `v` flag, under which Lever's email pattern is no
// regular expression, and then ignores it: the box is validated as if it had none. It says so once, on the console,
// the first time the box's validity is read with a value in it, and names the script that read it. The reference's
// fillers read it right after they write (Lever's fillInputTextField: `input.checkValidity()`, and `validity.valid` in
// about a hundred more), so the message landed on the extension's Errors page as the engine's.
//
// Here, in this frame's isolated world (the page's own scripts never see these prototypes), the reads that validate an
// input hide a pattern Chrome cannot compile for the moment of the read, and put it back as it was: the answer is the
// one Chrome gives (it ignores that pattern anyway), and Chrome never compiles it for us, so it says nothing. A pattern
// Chrome compiles, an empty box and any other element are read as they are. The page's own reads still compile it, and
// the message is then the page's. Not covered: a selector such as `input:invalid` (iCIMS's validation relay alone), and
// a page that styles `:invalid`, where Chrome compiles the pattern as the value is written.

const INSTALLED = Symbol.for('tailorit-autofill.engine.validity');
const MAX_PATTERNS = 64;

/** The flag Chrome compiles a pattern with: `v` where the browser has it, else `u`. */
function patternFlag() {
  try {
    new RegExp('a', 'v');
    return 'v';
  } catch {
    return 'u';
  }
}

/** Whether `pattern` compiles as Chrome compiles an input's pattern (`^(?:pattern)$`, the flag above), remembered by
 *  its text. */
export function createPatternCheck(flag = patternFlag()) {
  const known = new Map();
  return (pattern) => {
    const seen = known.get(pattern);
    if (seen !== undefined) return seen;
    let compiles = true;
    try {
      new RegExp(`^(?:${pattern})$`, flag);
    } catch {
      compiles = false;
    }
    if (known.size >= MAX_PATTERNS) known.clear();
    known.set(pattern, compiles);
    return compiles;
  };
}

const FLAGS = ['valueMissing', 'typeMismatch', 'patternMismatch', 'tooLong', 'tooShort', 'rangeUnderflow',
  'rangeOverflow', 'stepMismatch', 'badInput', 'customError', 'valid'];

/**
 * Installs the quiet reads on `win`'s HTMLInputElement (once a world): checkValidity, reportValidity, validity and
 * validationMessage. `validity` answers, for a box whose pattern is hidden, what its ValidityState said at that moment
 * (a ValidityState no longer live: the fillers read it at once).
 */
export function quietPatternChecks(win = globalThis) {
  const proto = win.HTMLInputElement?.prototype;
  if (!proto || proto[INSTALLED]) return false;
  const compiles = createPatternCheck();
  const getAttribute = win.Element.prototype.getAttribute;
  const removeAttribute = win.Element.prototype.removeAttribute;
  const setAttribute = win.Element.prototype.setAttribute;
  const valueOf = Object.getOwnPropertyDescriptor(proto, 'value')?.get;

  /** The pattern to hide while `input` is validated, or null. */
  function hidden(input) {
    const pattern = getAttribute.call(input, 'pattern');
    if (pattern === null || compiles(pattern)) return null;
    // An empty box is never matched against its pattern: Chrome compiles nothing.
    return valueOf && valueOf.call(input) === '' ? null : pattern;
  }
  /** `read()` with `input`'s pattern hidden where Chrome cannot compile it. */
  function quietly(input, read) {
    let pattern = null;
    try {
      pattern = hidden(input);
    } catch {
      pattern = null;
    }
    if (pattern === null) return read();
    removeAttribute.call(input, 'pattern');
    try {
      return read();
    } finally {
      setAttribute.call(input, 'pattern', pattern);
    }
  }

  for (const name of ['checkValidity', 'reportValidity']) {
    const original = proto[name];
    if (typeof original !== 'function') continue;
    Object.defineProperty(proto, name, {
      configurable: true, writable: true, enumerable: false,
      value: { [name]() {
        return quietly(this, () => original.call(this));
      } }[name],
    });
  }
  const validity = Object.getOwnPropertyDescriptor(proto, 'validity');
  if (validity?.get) {
    const read = validity.get;
    const ValidityState = win.ValidityState;
    Object.defineProperty(proto, 'validity', {
      configurable: true, enumerable: validity.enumerable,
      get() {
        let pattern = null;
        try {
          pattern = hidden(this);
        } catch {
          pattern = null;
        }
        if (pattern === null) return read.call(this);
        return quietly(this, () => {
          const live = read.call(this);
          const state = Object.create(ValidityState ? ValidityState.prototype : Object.prototype);
          for (const flag of FLAGS) Object.defineProperty(state, flag, { value: live[flag], enumerable: true });
          return Object.freeze(state);
        });
      },
    });
  }
  const message = Object.getOwnPropertyDescriptor(proto, 'validationMessage');
  if (message?.get) {
    const read = message.get;
    Object.defineProperty(proto, 'validationMessage', {
      configurable: true, enumerable: message.enumerable,
      get() {
        return quietly(this, () => read.call(this));
      },
    });
  }
  Object.defineProperty(proto, INSTALLED, { value: true });
  return true;
}
