// Lint config: TailorIT's base rules, plus the layer and purity rules that keep page content away from authority.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Globals the pure core may never touch: pass the value in, or return an effect for the orchestrator. */
const IMPURE_GLOBALS = ['window', 'self', 'document', 'navigator', 'location', 'history', 'chrome', 'browser', 'fetch',
  'XMLHttpRequest', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'crypto', 'performance',
  'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'requestIdleCallback',
  'queueMicrotask', 'structuredClone', 'MutationObserver', 'IntersectionObserver', 'ResizeObserver', 'Element',
  'HTMLElement', 'Node', 'Event', 'CustomEvent', 'EventTarget', 'DOMParser', 'TextEncoder', 'TextDecoder', 'Blob',
  'File', 'FileReader', 'DataTransfer', 'URL', 'URLSearchParams', 'atob', 'btoa', 'getComputedStyle', 'process',
  'Buffer', 'require', 'module', '__dirname', 'global'];

/** v3 Phase 4 (docs/SPEC-AMENDMENTS.md §12 Decision 6): the Submit exception's one door, dom/fillers/not-submit.ts's
 *  clickAdapterSubmit, is named nowhere but src/content/press.ts (imported, re-exported or read off a namespace). */
const SUBMIT_PRESS_RULE = {
  selector: "ImportSpecifier[imported.name='clickAdapterSubmit'], ExportSpecifier[local.name='clickAdapterSubmit'], "
    + "MemberExpression[property.name='clickAdapterSubmit']",
  message: 'Only src/content/press.ts presses the page\'s Submit (the person\'s Submit application, Submit mode Auto).',
};

/** v3 Phase 5: the auto-apply agent's press on a posting page's declared entry control (Apply, Application), named
 *  nowhere but src/content/press.ts, as clickAdapterSubmit is. */
const ENTRY_PRESS_RULE = {
  selector: "ImportSpecifier[imported.name='clickAdapterEntry'], ExportSpecifier[local.name='clickAdapterEntry'], "
    + "MemberExpression[property.name='clickAdapterEntry']",
  message: "Only src/content/press.ts presses a posting's entry control (the auto-apply agent's agent/enter).",
};

/** jr6 apply F2 (APPLYPLAN §5 F2 item 6, D7): an entry's generic second step ("Apply manually" in a dialog shown after
 *  our press), named nowhere but src/content/press.ts, as clickAdapterEntry is. */
const SECOND_STEP_PRESS_RULE = {
  selector: "ImportSpecifier[imported.name='clickSecondStep'], ExportSpecifier[local.name='clickSecondStep'], "
    + "MemberExpression[property.name='clickSecondStep']",
  message: "Only src/content/press.ts presses an entry's second step (after an entry press of ours).",
};

/** v3 Phase 5: Sign-in mode Auto's press on a sign-in form's button, named nowhere but src/content/sign-in.ts. */
const SIGN_IN_PRESS_RULE = {
  selector: "ImportSpecifier[imported.name='clickAdapterSignIn'], ExportSpecifier[local.name='clickAdapterSignIn'], "
    + "MemberExpression[property.name='clickAdapterSignIn']",
  message: "Only src/content/sign-in.ts presses a sign-in form's button (Sign-in mode Auto).",
};

/** v3 Phase 7b: Sign-in mode Auto's press on the control that shows a wall's form (Workday's "Sign in with email"),
 *  named nowhere but src/content/sign-in.ts, as clickAdapterSignIn is. */
const SIGN_IN_PRELUDE_RULE = {
  selector: "ImportSpecifier[imported.name='clickAdapterSignInPrelude'], "
    + "ExportSpecifier[local.name='clickAdapterSignInPrelude'], MemberExpression[property.name='clickAdapterSignInPrelude']",
  message: "Only src/content/sign-in.ts presses a sign-in page's prelude control (Sign-in mode Auto).",
};

/** 2026-12-08: Sign-in mode Auto's press on a sign-in page's switch to the account's creation (Workday's Create
 *  Account link, after the site refused the sign-in), named nowhere but src/content/sign-in.ts, as clickAdapterSignIn
 *  is. */
const SIGN_IN_SWITCH_RULE = {
  selector: "ImportSpecifier[imported.name='clickAdapterCreateAccountSwitch'], "
    + "ExportSpecifier[local.name='clickAdapterCreateAccountSwitch'], "
    + "MemberExpression[property.name='clickAdapterCreateAccountSwitch']",
  message: "Only src/content/sign-in.ts presses a sign-in page's switch to Create Account (Sign-in mode Auto).",
};

/** v3 Phase 5 review: the wrappers around those two doors, press.ts pressEntry and sign-in.ts signIn, are called by
 *  src/content/runtime.ts alone (the agent's agent/enter from the worker, a run's sign-in pause), so no other module can
 *  reach a door through them. */
const ENTRY_WRAPPER_RULE = {
  selector: "ImportSpecifier[imported.name='pressEntry'], ExportSpecifier[local.name='pressEntry'], "
    + "MemberExpression[property.name='pressEntry'], "
    // jr6 apply F2: and pressSecondStep, the second step's wrapper.
    + "ImportSpecifier[imported.name='pressSecondStep'], ExportSpecifier[local.name='pressSecondStep'], "
    + "MemberExpression[property.name='pressSecondStep']",
  message: "Only src/content/runtime.ts calls press.ts's pressEntry and pressSecondStep (an entry: the person's, the "
    + "queue's, the agent's).",
};
const SIGN_IN_WRAPPER_RULE = {
  selector: "ImportDeclaration[source.value=/(^|\\/)sign-in$/] > ImportSpecifier[imported.name='signIn'], "
    + "ImportDeclaration[source.value=/(^|\\/)sign-in$/] > ImportNamespaceSpecifier, ExportSpecifier[local.name='signIn']",
  message: "Only src/content/runtime.ts calls sign-in.ts's signIn (Sign-in mode Auto at a run's pause, or the agent's entry).",
};

/** jr6 ENGINE E2 (JZ-4): the upload filler's press of an upload's declared reveal link, named nowhere but
 *  src/dom/fillers/upload.ts. (Applied at the forms merge, BUILD.md 4b.) */
const UPLOAD_REVEAL_RULE = {
  selector: "ImportSpecifier[imported.name='clickUploadReveal'], ExportSpecifier[local.name='clickUploadReveal'], "
    + "MemberExpression[property.name='clickUploadReveal']",
  message: "Only src/dom/fillers/upload.ts presses an upload's reveal link.",
};
/** jr6 line W review revD-05 (the forms merge, round 2): the reveal door's wrapper, upload.ts revealUpload, is called
 *  by src/content/pass.ts alone (the pass's guarded write of a file), as the other doors' wrappers are by runtime.ts; so
 *  no other module reaches the reveal press through it, named or read off a namespace. */
const UPLOAD_REVEAL_WRAPPER_RULE = {
  selector: "ImportSpecifier[imported.name='revealUpload'], ExportSpecifier[local.name='revealUpload'], "
    + "MemberExpression[property.name='revealUpload']",
  message: "Only src/content/pass.ts calls upload.ts's revealUpload (the pass's write of a file).",
};

/** jr7 ENGINE-7 E2 item 4 (UKGR-10, EFA-6): the upload-prompt door's press, named nowhere but
 *  src/dom/fillers/upload-prompt.ts, and its wrapper, answerUploadPrompt, called by src/content/pass.ts alone. */
const UPLOAD_PROMPT_RULE = {
  selector: "ImportSpecifier[imported.name='clickUploadPrompt'], ExportSpecifier[local.name='clickUploadPrompt'], "
    + "MemberExpression[property.name='clickUploadPrompt']",
  message: "Only src/dom/fillers/upload-prompt.ts presses an upload prompt's control.",
};
const UPLOAD_PROMPT_WRAPPER_RULE = {
  selector: "ImportSpecifier[imported.name='answerUploadPrompt'], ExportSpecifier[local.name='answerUploadPrompt'], "
    + "MemberExpression[property.name='answerUploadPrompt']",
  message: "Only src/content/pass.ts calls upload-prompt.ts's answerUploadPrompt (the pass's write of a file).",
};

/** jr7 ENGINE-7 E2 item 5 (UKGR-9): the editor-opener door's press, named nowhere but
 *  src/dom/fillers/editor-opener.ts, and its wrapper, openEditors, called by src/content/orchestrator.ts alone. */
const EDITOR_OPENER_RULE = {
  selector: "ImportSpecifier[imported.name='clickEditorOpener'], ExportSpecifier[local.name='clickEditorOpener'], "
    + "MemberExpression[property.name='clickEditorOpener']",
  message: "Only src/dom/fillers/editor-opener.ts presses an editor's opener.",
};
const EDITOR_OPENER_WRAPPER_RULE = {
  selector: "ImportSpecifier[imported.name='openEditors'], ExportSpecifier[local.name='openEditors'], "
    + "MemberExpression[property.name='openEditors']",
  message: "Only src/content/orchestrator.ts calls editor-opener.ts's openEditors (a step's fill).",
};

/** jr7 ENGINE-7 E2 item 6 (DF7-V4, built off): the block-save door's press, named nowhere but
 *  src/dom/fillers/block-save.ts, and its wrapper, saveBlockForm, which no module calls until the door is on (then
 *  src/content/repeatables.ts alone: INT-7's wiring). */
const BLOCK_SAVE_RULE = {
  selector: "ImportSpecifier[imported.name='clickBlockSave'], ExportSpecifier[local.name='clickBlockSave'], "
    + "MemberExpression[property.name='clickBlockSave']",
  message: "Only src/dom/fillers/block-save.ts presses a block's own Save.",
};
const BLOCK_SAVE_WRAPPER_RULE = {
  selector: "ImportSpecifier[imported.name='saveBlockForm'], ExportSpecifier[local.name='saveBlockForm'], "
    + "MemberExpression[property.name='saveBlockForm']",
  message: "Only src/content/repeatables.ts calls block-save.ts's saveBlockForm, once the door is on (Q7-1).",
};

/** Raw HTML, eval and form submission, banned everywhere in src: nothing may submit, and nothing parses markup. */
const UNSAFE_SYNTAX = [
  SUBMIT_PRESS_RULE,
  ENTRY_PRESS_RULE,
  SECOND_STEP_PRESS_RULE, // jr6 apply F2
  SIGN_IN_PRESS_RULE,
  SIGN_IN_PRELUDE_RULE,
  SIGN_IN_SWITCH_RULE,
  ENTRY_WRAPPER_RULE,
  SIGN_IN_WRAPPER_RULE,
  UPLOAD_REVEAL_RULE, // jr6 ENGINE E2 (JZ-4)
  UPLOAD_REVEAL_WRAPPER_RULE, // jr6 revD-05
  UPLOAD_PROMPT_RULE, // jr7 ENGINE-7 E2 item 4
  UPLOAD_PROMPT_WRAPPER_RULE, // jr7 ENGINE-7 E2 item 4
  EDITOR_OPENER_RULE, // jr7 ENGINE-7 E2 item 5
  EDITOR_OPENER_WRAPPER_RULE, // jr7 ENGINE-7 E2 item 5
  BLOCK_SAVE_RULE, // jr7 ENGINE-7 E2 item 6
  BLOCK_SAVE_WRAPPER_RULE, // jr7 ENGINE-7 E2 item 6
  { selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]", message: 'Build DOM nodes; never assign markup.' },
  { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'Build DOM nodes; never insert markup.' },
  { selector: "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]", message: 'No document.write.' },
  { selector: "CallExpression[callee.name='eval']", message: 'No eval.' },
  { selector: "NewExpression[callee.name='Function']", message: 'No new Function.' },
  { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'No raw HTML in React.' },
  { selector: "CallExpression[callee.property.name=/^(submit|requestSubmit)$/]", message: 'The extension never submits a form.' },
  { selector: 'DebuggerStatement', message: 'No debugger statements.' },
];

const TIMERS = ['setTimeout', 'setInterval'].map((name) => ({
  name,
  message: 'Timers live only in src/dom/time.ts and src/background/timers.ts: no fixed sleeps in fill logic.',
}));

const restrictImports = (patterns) => ['error', { patterns }];

export default tseslint.config(
  // engine/dist is built from engine/src (engine/README.md).
  { ignores: ['node_modules/**', '.output*/**', '.wxt/**', 'e2e/artifacts/**', 'test-results/**', 'engine/dist/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': ['error', ...UNSAFE_SYNTAX],
      'no-restricted-globals': ['error', ...TIMERS],
      'no-restricted-properties': ['error',
        { object: 'window', property: 'setTimeout', message: TIMERS[0].message },
        { object: 'window', property: 'setInterval', message: TIMERS[0].message }],
      '@typescript-eslint/no-restricted-imports': restrictImports([
        { group: ['wxt/browser', '@wxt-dev/browser'], message: 'Only src/platform touches the browser APIs.' },
      ]),
    },
  },
  { files: ['src/shared/log.ts'], rules: { 'no-console': 'off' } },
  { files: ['src/dom/time.ts', 'src/background/timers.ts'], rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' } },
  { files: ['src/platform/**'], rules: { '@typescript-eslint/no-restricted-imports': 'off' } },
  {
    files: ['src/core/**/*.ts'],
    // *.testkit.ts: Node-side helpers for the core's tests (they load the bundled vocabularies from disk).
    ignores: ['src/core/**/*.test.ts', 'src/core/**/*.testkit.ts'],
    // No disable comments in the core: purity is not negotiable file by file.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-restricted-globals': ['error', ...IMPURE_GLOBALS.map((name) => ({
        name, message: 'The core is pure: pass the value in, or return an effect for the orchestrator.' }))],
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: 'No randomness in the core.' },
        { object: 'Date', property: 'now', message: 'Time is injected as `now`.' },
        { object: 'globalThis', message: 'No ambient globals in the core.' }],
      'no-restricted-syntax': ['error', ...UNSAFE_SYNTAX,
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'Time is injected as `now`.' },
        { selector: "CallExpression[callee.name='Date']", message: 'Date() reads the clock.' },
        { selector: 'ImportExpression', message: 'No dynamic import in the core.' }],
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [
          { group: ['wxt', 'wxt/*', '@wxt-dev/*', 'react', 'react-dom', 'react/*', 'react-dom/*', 'zod', 'zod/*'],
            message: 'The core imports no framework, browser API or zod: it works on validated data.' },
          { group: ['**/dom/**', '**/platform/**', '**/adapters/**', '**/content/**', '**/background/**', '**/ui/**',
            '**/entrypoints/**', '**/messaging/**', '**/shared/**', '@/*', '~/*', '#imports'],
            message: 'The core never imports impure layers.' },
          { group: ['node:*', 'fs', 'path', 'crypto'], message: 'No Node APIs in the core.' },
          { group: ['**/contract/**'], allowTypeImports: true, message: 'The core may only import types from the contract.' },
        ],
      }],
    },
  },
  {
    // The adapters' URL parsers and the application key run in the core's Vitest project, and are pure like it.
    files: ['src/adapters/**/url.ts', 'src/adapters/application-key.ts'],
    rules: {
      'no-restricted-globals': ['error', ...IMPURE_GLOBALS.map((name) => ({
        name, message: 'URL parsing is pure: it reads the address it is given, never the page, the clock or the browser.' }))],
      '@typescript-eslint/no-restricted-imports': restrictImports([
        { group: ['**/dom/**', '**/platform/**', '**/content/**', '**/background/**', '**/ui/**', '**/entrypoints/**',
          '**/messaging/**', '**/shared/**', 'wxt', 'wxt/*', '@wxt-dev/*', 'react', 'react-dom', 'zod', 'node:*'],
          message: 'URL parsing imports only the core and the application key.' },
      ]),
    },
  },
  {
    files: ['src/dom/**/*.ts'],
    ignores: ['src/dom/**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...TIMERS, ...['chrome', 'browser', 'window', 'document', 'fetch'].map((name) => ({
        name, message: 'The DOM layer works from el.ownerDocument and its defaultView, never page globals.' }))],
      '@typescript-eslint/no-restricted-imports': restrictImports([
        { group: ['**/platform/**', '**/background/**', '**/ui/**', '**/content/**', 'react', 'react-dom', 'wxt/*', '#imports'],
          message: 'The DOM layer imports only core types.' },
      ]),
    },
  },
  { files: ['src/dom/time.ts'], rules: { 'no-restricted-globals': 'off' } },
  {
    // The page-world bridge runs in the page's own world (docs/SPEC-AMENDMENTS.md §12): it imports its protocol and
    // nothing else of the app, no framework and no browser API, so it stays tiny and can hold no data.
    files: ['src/page/**/*.ts'],
    ignores: ['src/page/**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...TIMERS, ...['chrome', 'browser', 'window', 'document', 'postMessage', 'fetch',
        'XMLHttpRequest', 'localStorage', 'sessionStorage', 'indexedDB'].map((name) => ({
        name, message: 'The page-world bridge works from the document it is given, and reaches no extension or network API.' }))],
      // v5 p2-detect: the page-world submit watcher (src/page/submit-watch.ts) imports only its own protocol too.
      '@typescript-eslint/no-restricted-imports': restrictImports([
        // v5 p2-fill (PLAN decision 14): the page patches (src/page/patches.ts) import their protocol and their two
        // patches beside them (./dialogs, ./picker), which import only the protocol in turn.
        { regex: String.raw`^(?!\.\./dom/(?:bridge-protocol|submit-net-protocol|patch-protocol)$|\./(?:dialogs|picker)$)`,
          message: 'A page-world script imports only its protocol (the page patches, their two patches beside them).' },
      ]),
    },
  },
  {
    // v3 Phase 8: the sentinel runs on every https page the person turned on (docs/SPEC-AMENDMENTS.md §12 Decision 13):
    // it reads the page it is given and writes nothing, and holds no React, no zod and no browser API (its one message
    // goes through src/platform/sentinel.ts); scripts/check-build.mjs holds its bundle to its budget.
    files: ['src/sentinel/**/*.ts'],
    ignores: ['src/sentinel/**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...TIMERS, ...['chrome', 'browser', 'window', 'document', 'postMessage', 'fetch',
        'XMLHttpRequest', 'localStorage', 'sessionStorage', 'indexedDB'].map((name) => ({
        name, message: 'The sentinel works from the document it is given, and reaches no extension or network API.' }))],
      '@typescript-eslint/no-restricted-imports': restrictImports([
        { regex: String.raw`^(?!(?:\.\./dom/(?:form-score|page-signals|time)|\.\./shared/(?:hosts|recognition)|\./recognise)$)`,
          message: 'The sentinel imports only the form score, the page signals, the timers, the host list and the reasons.' },
      ]),
    },
  },
  {
    files: ['src/background/**/*.ts'],
    ignores: ['src/background/**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...TIMERS, { name: 'document', message: 'The worker has no document.' },
        { name: 'window', message: 'The worker has no window.' }],
      '@typescript-eslint/no-restricted-imports': restrictImports([
        { group: ['**/dom/**', '**/content/**', '**/ui/**', 'react', 'react-dom'], message: 'The worker never imports the DOM layer or the UI.' },
        { group: ['wxt/browser', '@wxt-dev/browser'], message: 'Only src/platform touches the browser APIs.' },
      ]),
    },
  },
  { files: ['src/background/timers.ts'], rules: { 'no-restricted-globals': ['error',
    { name: 'document', message: 'The worker has no document.' }, { name: 'window', message: 'The worker has no window.' }] } },
  {
    files: ['src/content/**/*.{ts,tsx}'],
    // v5 p1-shell: the in-page card's views, which only the sidebar's bundle imports (the content script holds no React).
    ignores: ['src/content/ui/card.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': restrictImports([
        // src/ui as seen from src/content (../ui) and from src/content/ui (../../ui); the content's own ./ui is allowed.
        { group: ['react', 'react-dom', 'react/*', 'react-dom/*', '../ui', '../ui/**', '../../ui', '../../ui/**'],
          message: 'Only content/ui/card.tsx, which the sidebar bundle alone imports, may import React and the report.' },
        { group: ['wxt/browser', '@wxt-dev/browser'], message: 'Only src/platform touches the browser APIs.' },
      ]),
    },
  },
  // The one module that presses the page's Submit for the person, and (v3 Phase 5) a posting's entry control for the
  // agent (content/press.ts's header).
  { files: ['src/content/press.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== SUBMIT_PRESS_RULE && rule !== ENTRY_PRESS_RULE
      && rule !== SECOND_STEP_PRESS_RULE)] } }, // jr6 apply F2: and the second step's door
  // v3 Phase 5: the one module that presses a sign-in form's button, and (v3 Phase 7b) a sign-in page's prelude control
  // (content/sign-in.ts's header).
  { files: ['src/content/sign-in.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== SIGN_IN_PRESS_RULE && rule !== SIGN_IN_PRELUDE_RULE
      && rule !== SIGN_IN_SWITCH_RULE)] } },
  // v3 Phase 5 review: the one module that calls the doors' wrappers (the agent's entry, a run's sign-in).
  { files: ['src/content/runtime.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== ENTRY_WRAPPER_RULE && rule !== SIGN_IN_WRAPPER_RULE)] } },
  // jr6 ENGINE E2 (JZ-4): the one module that presses an upload's declared reveal link (dom/fillers/upload.ts's header).
  { files: ['src/dom/fillers/upload.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== UPLOAD_REVEAL_RULE)] } },
  // jr6 revD-05: the one module that calls the reveal door's wrapper (content/pass.ts, a file's write).
  { files: ['src/content/pass.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== UPLOAD_REVEAL_WRAPPER_RULE && rule !== UPLOAD_PROMPT_WRAPPER_RULE)] } },
  // jr7 ENGINE-7 E2 item 5: the one module that presses an editor's opener, and the one that calls its wrapper.
  { files: ['src/dom/fillers/editor-opener.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== EDITOR_OPENER_RULE)] } },
  { files: ['src/content/orchestrator.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== EDITOR_OPENER_WRAPPER_RULE)] } },
  // jr7 ENGINE-7 E2 item 4: the one module that presses an upload prompt's control (dom/fillers/upload-prompt.ts).
  { files: ['src/dom/fillers/upload-prompt.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== UPLOAD_PROMPT_RULE)] } },
  // jr7 ENGINE-7 E2 item 6 (built off): the one module that presses a block's own Save, and the one that will call it.
  { files: ['src/dom/fillers/block-save.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== BLOCK_SAVE_RULE)] } },
  { files: ['src/content/repeatables.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => rule !== BLOCK_SAVE_WRAPPER_RULE)] } },
  // Tests drive the wrappers directly (never the doors).
  { files: ['src/**/*.test.{ts,tsx}'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => ![ENTRY_WRAPPER_RULE, SIGN_IN_WRAPPER_RULE, UPLOAD_REVEAL_WRAPPER_RULE,
      UPLOAD_PROMPT_WRAPPER_RULE, EDITOR_OPENER_WRAPPER_RULE, BLOCK_SAVE_WRAPPER_RULE].includes(rule))] } }, // jr7 ENGINE-7 E2: and the doors' wrappers
  // But for the one test of Sign-in mode Auto's two doors on their own (the v3 Phase 6/7b review, C2).
  { files: ['src/dom/fillers/sign-in-doors.browser.test.ts'], rules: { 'no-restricted-syntax': ['error',
    ...UNSAFE_SYNTAX.filter((rule) => ![ENTRY_WRAPPER_RULE, SIGN_IN_WRAPPER_RULE, UPLOAD_REVEAL_WRAPPER_RULE,
      SIGN_IN_PRESS_RULE, SIGN_IN_PRELUDE_RULE, SIGN_IN_SWITCH_RULE].includes(rule))] } },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': restrictImports([
        { group: ['**/dom/**', '**/content/**', '**/background/**', '**/platform/chrome'], message: 'The UI talks to the worker through messaging only.' },
        { group: ['wxt/browser', '@wxt-dev/browser'], message: 'Only src/platform touches the browser APIs.' },
      ]),
    },
  },
  { files: ['src/ui/**/*.tsx', 'src/entrypoints/**/*.tsx', 'src/content/ui/card.tsx'], ...reactHooks.configs.flat.recommended },
  {
    files: ['**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly', URL: 'readonly', Buffer: 'readonly', setTimeout: 'readonly',
        clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', fetch: 'readonly', AbortSignal: 'readonly' },
    },
  },
  {
    // The autofill engine (engine/README.md): the reference extension's code, converted to TypeScript without changing
    // what it does, and typed loosely (engine/tsconfig.json; tsc checks what types it has). Every rule of the
    // recommended sets applies, and the repository's consistent-type-imports, but these, which would each ask for a
    // change the conversion does not make: to behaviour (an unused binding or parameter, `var` and its hoisting, a
    // regular expression's source), or to the reference's own way of writing it (an empty catch, `a && b()` statements,
    // an assignment in a condition, a lexical declaration in a case, `const self = this`, obj.hasOwnProperty, `let`
    // never assigned again); and `any` is the type most of its values have.
    files: ['engine/src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-this-alias': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-cond-assign': 'off',
      'no-useless-escape': 'off',
      'no-control-regex': 'off',
      'no-case-declarations': 'off',
      'no-prototype-builtins': 'off',
      'no-var': 'off',
      'prefer-const': 'off',
    },
  },
  {
    // The engine's ambient names: a script, not a module (an import would make its `chrome` no global), so it names the
    // browser's types with an `import()` type.
    files: ['engine/src/env.d.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
  {
    // The `console` package's stand-in, a CommonJS module (engine/src/platform/console.d.ts says why it stays one).
    files: ['engine/src/platform/console.js'],
    languageOptions: { sourceType: 'commonjs', globals: { module: 'writable', console: 'readonly' } },
  },
);
