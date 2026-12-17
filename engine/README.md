# The autofill engine

The extension fills applications the way its reference build did. That build is TailorIT's earlier autofill extension,
a Plasmo/Parcel app whose sources were kept as `TailorIT-autofill-refer-source`. This folder holds the engine: the
reference's site fillers and everything they run on, as TypeScript in `src/`, and the script that bundles it.

Where a reference filler supports a page, it fills each step of the application, and the reference's own rules find and
press its Next and Submit and read whether the Submit went through. The extension's run keeps its checks around them.
The extension's own adapters (`src/adapters`) fill only the frames that no reference filler claims.

```
engine/
  src/            the engine's TypeScript, one module per file
    entries/        content.ts: the driver injected into a frame; background.ts: the reference's browser-only handlers
    driver/         what the driver adds around the fillers: navigation.ts (the reference's Next, Submit and
                    confirmation rules, which the driver offers the run), keeper.ts (one filler per application),
                    validity.ts (quiet validity reads)
    sites/          the site fillers, a folder per site (index.ts: its filler; rules.ts: reading its form;
                    operations.ts: filling it), and at the top the modules several sites share
    fill/           what every filler runs on: crawler/ (the base fillers, the factory that picks a site's, the site
                    a page is), methods/ (answers, filling a control, cancellation, cover letters), shared/,
                    pre-autofill-flow/, and session.ts (the page's job id and running filler)
    core/           the reference's helpers: XPath and DOM reads, pagination, supported sites, phone country codes ...
    api/            the requests the reference sent its backend, which the extension's worker answers now
    background/     the reference's background handlers (handlers/: one per message, each file named after its message)
                    and what they share
    navigation/     the reference's Next-page helpers (iCIMS, iSolved, the navigation state)
    store/          the reference's zustand stores
    utils/          small helpers
    platform/       stand-ins for what the reference relied on but this extension does not ship ("Stand-ins")
    constants/      the engine's constant values ("Constants")
    env.d.ts        the names the engine reads that no module declares: chrome, and what it reads off window
    untyped.d.ts    how TypeScript reads an untyped value ("Types")
  tsconfig.json   the engine's TypeScript settings ("Types")
  package.json    not a package: it has no "type", so the build reads each file as what it is (it says why)
  build.mjs       esbuild: src -> dist/content.js and dist/background.js
  dist/           build output (git-ignored); wxt.config.ts publishes dist/content.js as engine.js
```

## Building and checking

`wxt build` and `wxt` (dev) build the engine first through the `ready` hook in `wxt.config.ts`. To build it on its own:

```
npm run engine:build                # minified
node engine/build.mjs --dev         # unminified, inline source maps, the fillers' console kept
npx tsc -p engine/tsconfig.json     # the engine's types (scripts/verify.mjs and CI run this; npm run typecheck does not)
```

esbuild only strips the types; `tsc` checks them. Each package the engine imports is pinned to the one file the
reference's build loaded (`PACKAGE_FILES` in `build.mjs`): the reference required them as CommonJS, and an ES import
would resolve some to their ES builds, which are other code. The build fails on an import of a package it does not pin.
`scripts/check-build.mjs` checks that every build ships `engine.js` within its budget and that the bundle names none of
the reference's backend hosts. `test/engine-bundle.test.ts` builds the engine into a temporary folder and checks that
every reference background handler can be called.

In the e2e build only, a run uses the engine only after a spec sets `e2e:engine` to `true` in `storage.session`, as
`e2e/specs/96-engine.spec.ts` (the panel) and `e2e/specs/98-engine-auto.spec.ts` (the agent and the queue) do. This
lets the older specs keep testing the extension's own adapters, which still fill every frame no reference filler claims.
`check-build.mjs` fails any production bundle that contains the key.

## Where the source came from (v4.0)

Until v4.0 this folder vendored the reference's build output as it was (`engine/ref`: Parcel's CommonJS, minified),
with hand-written shims and entries beside it, and the build edited two of the vendored files as it bundled them. In
v4.0 all of it became the TypeScript in `src/`, by a conversion that changed nothing the engine does:

- Each module became an ES module, written out as readable statements (`a && b()` as `if (a) b()`, the enums
  TypeScript had compiled as the objects they build), and was placed in the layout above. Files are named in kebab case,
  except the background handlers, each named after the message it answers.
- Each constant value moved to `constants/` ("Constants"): those at the top of a module, and the plain values declared
  inside functions.
- The build's two edits are in the source now, in the functions they change: Paylocity's typed date
  (`sites/paylocity/operations.ts typeCharacters`, 2026-12-07: a date box gets the whole value, not each typed part,
  which it rejected with a "does not conform to the required format" warning) and a group of radio buttons sent as a
  checkbox rule (`fill/methods/answer.ts serializeRuleForRequest`, 2026-12-08: the request's copy says
  `inputType: "radio"`, and the worker plans one choice, `answerer.ts kindOf`). `test/engine-fixes.test.ts` runs both.
- Types were added only where they change no code ("Types").

How that was checked:

- Every original module and data file (940) against its converted one, each brought to one canonical form: imports
  and moved constants named by what they refer to, types stripped as the build strips them, both printed through
  esbuild's syntax minifier, and each moved constant's value compared with the original's (two copies merged into one
  definition but written differently, Jacobs' and Amazon's button selectors, come to the same string). Every value in
  `constants/` is plain data: computing it runs no code of the engine's and changes nothing. All are the same, but for
  the exceptions below. The check itself was tried on 17 deliberate changes (a constant's value, an import's order, a
  default parameter, `?.`, an operator, a regular expression's flag, a `declare` field made a real one, ...): it
  reported every one.
- The order each bundle runs its modules' top-level code: the same for every module that has an effect.
- Strict mode: the reference's bundles ran as strict-mode code (its content bundle began with `"use strict"`, and its
  background bundle is an ES module), and so do these: `tsconfig.json`'s `alwaysStrict` makes every module strict,
  and the content bundle begins as the reference's did. The canonical form reads every module as strict, so the
  reference's modules were also searched for what sloppy code does differently: none reads a function declared in a
  block from outside that block, calls `eval` directly, or assigns a parameter that `arguments` would see.
- The bundles built from `src/` and from the same modules in JavaScript before any type was written: the same bytes,
  built without esbuild's short names (which it picks by the output's characters, module paths among them) and with
  each module's path label read alike.
- The background bundle loaded beside the reference's: the same 47 handlers, and the same answer from
  `engineSupportsAddress` for 551 addresses.
- The repository's tests: unit, browser mode, and the e2e engine specs.

The exceptions, each reviewed:

- 109 calls read a function off an imported module (`_x.f(...)`, which called it with the module as `this`) and now call
  it directly (`f(...)`, which in strict mode passes no `this`). None of the 59 functions called so uses `this` (lodash's
  `pick` hands it to an inner function that ignores it).
- 26 calls in `driver/navigation.ts` read one of 4 functions off a namespace import (`_pagenation.getPaginationAdvanceCheck(...)`),
  as the driver always did; the namespace they pass as `this` is now an ES module's own, where it was a CommonJS
  module's exports. None of the 4 reads `this`.
- Jacobs' filler loaded `fill/methods/answer` and `fill/methods/dom` from inside a function (`await require`); it imports
  them now. Both had run by then already, so the bundles run every module in the same order.
- `constants/enums.ts` holds only data, and runs a little earlier: `constants/core-enums.ts` re-exports one of its values.
- The reference required `lodash-es` whole (CommonJS); the engine imports the 7 functions it calls, so esbuild leaves
  out the 470 lodash modules none of them needs. What those do as they load (lodash's chain wrapper and placeholders
  set themselves up) touches only modules that are left out too.
- A list, object, set, map or regular expression that several constants held alike is one value now, where each had its
  own (28 definitions); one from inside a function is made once, where each call made its own. Every use of each only
  reads it, so nothing can tell.
- TypeScript refuses an `if` whose body is an empty statement: the reference's 6 `if (x);` are
  `if (x) { /* the reference's empty statement */ }`, the same code.
- Parcel's helper module (the reference's `engine/shims/parcel-helpers.js`) went with the CommonJS that called it: 940 of
  the 941 original files have a converted one.

Kept as the reference had it, though it looks wrong: `sites/brassring/operations.ts` calls `getSelectOptions`, which
only `sites/brassring/rules.ts` defines (not exported), so those two lines throw a ReferenceError when they run (a
Brassring state field's wait then ends at once, and the filler waits 200 ms instead); and `sites/adp-myjobs/deep-query.ts`
reads the global `HTMLElement` and `ShadowRoot` in comma expressions, to no effect.

## Changes since v4.0

Since v4.0 the engine is changed where the owner decides the reference's behaviour is not TailorIT's (2026-12-09, the
owner's decision: "The engine is ordinary source: deliberate behaviour changes for these fixes are allowed, each listed
in engine/README.md and covered by a test"). Each change is listed here with the function it is in, why, and the test that
holds it; anything the reference did that is not listed is still done as it did it. `test/engine-fixes.test.ts` runs the
changes that need no page, `test/engine-hidden-waits.test.ts` the waits of a hidden document,
`src/adapters/adp/engine-wfn.browser.test.ts` the ADP Workforce Now ones that read a page. The changes are grouped by the
module they are in: a later change goes under its module's group, or in a group of its own before the worker's side.

What a fill asks the worker (`fill/methods/answer.ts`):

- 2026-12-09 (the owner's decision on AI answers: "Never more characters than the box allows"; "a one-line box at most 20
  words"): the request's copy of a rule keeps its text box's own `maxlength` (`maxLength`, as an input or a text area
  sets it), which the copy dropped with `$input`, and says when the box takes lines (`inputType: "textarea"`: a text area,
  or a rich text editor; a group of radio buttons still says `"radio"`). The worker plans such a rule as a text area
  with that limit (`src/background/engine/answerer.ts`), so an AI answer or draft is never longer than the box takes,
  and a one-line box is answered on one line. 2026-12-10 (the audit's R3-01): the worker plans a text or number rule
  as a text area only where its question, read as a one-line box, is an open one (a free-text question, or one the
  rules do not know); a profile or legal question asked in a text area ("Name of current employer", "Are you legally
  authorized to work in the United States?") is planned as the one-line box it was before 2026-12-09, so the profile
  answers it, its `maxLength` kept and, the box being a text area, its lines too (`answerer.ts asksOpenly`, `oneLine`;
  answerer.test.ts "a text area's question"). Test: engine-fixes "keeps a text box's own maxlength".
- 2026-12-10 (the audit's S6-04): `requestAutofillResults` never asks the streamed answers (`getGptResultsStream`, a
  port to the worker): every fill asks `getGptResults`. The reference streamed where its `getAutofillConfig` said so,
  and also where that read failed or took over a second (`autofill-stream-config.ts readAutofillStreamEnabled`, which it
  no longer calls); the worker serves no stream (it answers `autofillStreamEnabled: false`), so a slow or failed read
  (a worker waking up) ended the fill's answers in an error. Test: engine-fixes "asks getGptResults for every fill, never
  the stream, however late or failed the config answer" (a config answered after 1.5 s, and one that fails, both lead to
  `getGptResults`, and no port is opened).

What a fill asks of its cover letter (`fill/methods/cover-letter.ts`), 2026-12-11, the owner: "If Coverletter settings
is just Only when the application requires it and coverletter on application is optional, should not make the
coverletter and don't have to upload it":

- `startAutofillCoverLetterRequest`'s ask (`generateAutofillCoverLetter`) says `required: true` where one of the
  cover-letter boxes it is for is a rule the form requires (`rule.required === true`); the reference's ask said nothing
  of it. On the worker's side, under the person's cover-letter setting in TailorIT "Only when the application requires
  it" (the profile's `documents.coverLetters`, TailorIT's default, taken too when the profile cannot be read), an ask
  without it is answered with no letter and TailorIT is not asked (`src/background/engine/handlers.ts
  generateAutofillCoverLetter`), and the planner gives such a box no answer (`src/core/plan/frame.ts optionalLetter`),
  so the filler leaves it empty and its row reads missed, which an optional field never counts as; under "Always", and
  for a box the form requires, as before. Tests: engine-fixes "says in its cover-letter ask when the form requires one of
  its cover-letter boxes, and only then"; `src/background/engine/handlers.test.ts` "writes none for boxes the form
  leaves all optional", "asks TailorIT, which may write one, for a box the form requires".

ADP Workforce Now (`sites/adp-workforcenow`), 2026-12-09, the owner: "currency type is not applied automatically on adp
... fix it too", and the decision on pay ("Pay basis (Annually/Hourly): the profile's period, else the posting's, else
Annually; the amount is written in that basis"; the currency "the profile's expected-salary currency, else the
posting's currency, else the posting country's, else the profile address country's"):

- The desired salary's currency is labelled `<title> - Select currency type` (`salary.ts getAdpSalaryControls`), as the
  extension's own scan labels the same select (`src/adapters/adp labelFor`, `labelSuffix`), so the panel's row for it is
  the page's; the reference added the select's id (`[add_info_select_box]`) to tell two salary blocks apart, and the id
  is still added where two blocks share a title. Test: engine-wfn "labels the currency by the block and the select".
- The block's pay basis (Annually | Hourly) is a rule of its own, `<title> pay basis` (a `radio-group` rule: `rules.ts
  extractSalaryRules`), which the worker answers before it asks the amount, and asks the amount in the basis chosen.
  `runPreFillForm` no longer clicks Annually before any rule is read (the reference's `preselectDesiredSalaryControls`,
  removed). Its progress reads filled once a basis is chosen (`salary.ts reconcileAdpSalaryProgress`). Tests:
  engine-wfn "sends the pay basis, the currency and the amount, in that order", "reads the pay basis as missed until";
  engine-fixes "no longer clicks ADP's Annually".
- The block's rules are sent, and filled, in the order ADP checks them: the pay basis, the currency, then the amount
  (the reference sent the amount first, which ADP refuses while no currency is chosen: its `emptyCurrencyField`).
  Test: engine-wfn "sends the pay basis, the currency and the amount, in that order".
- A currency the page shows is kept only where it is the answer's (or there is no answer): `operations.ts
  fillCustomSelectField` replaces another (the reference kept any, so ADP's own USD stood beside a profile's EUR pay).
  Test: engine-fixes "replaces a currency ADP shows".
- The currency is told the requisition's posted country, as the work-authorization questions are (`job-country.ts
  needsAdpJobCountry`: "Target job country: United States (US), from this ADP requisition's posted location." in its
  description), so the worker can choose the posting country's currency where TailorIT's own lookup names none. Test:
  engine-fixes "tells ADP's salary currency the requisition's posted country".

ADP Workforce Now's last step, 2026-12-09, the owner: "And if I select this selectbox, full name input field is appeared.
it should be applied automatically too" (this replaces the decision of 2026-11-06 that the box was always the person's):

- The self-attestation's box ("Yes, I agree to sign electronically.") and the name box its tick draws ("Please type your
  full name.") are answered like any field (`index.ts getAnswerRules` no longer drops them): the worker's consent rules
  tick the box the form requires and type the person's full legal name, and the filler's combo round finds the name box
  the tick drew and fills it in the same fill. The box's rule carries the page's attestation message as its description
  (`rules.ts extractSelfAttestationRules`), so the consent rules read what the person attests (an employer's "I did not
  use AI" is never ticked in a run that used AI). Tests: engine-fixes "answers ADP's self-attestation box"; engine-wfn
  "sends the box with what the person attests".

ADP Workforce Now's address and dates, 2026-12-11, the owner (Address Line 1 typed plainly and drawn red, Google's
suggestions under it): "you should follow how to write the answer on refer-source (check again). Maybe write whole
address on Address Line1, and select". The reference's backend steered the address lookup's search with an AI; the
worker steers it by words (`src/background/engine/search.ts`), and three things the reference left to that AI, or to
its timing, are the filler's now:

- `native-address.ts selectAdpNativeAddress` asks the search with the street, the city and the state as the profile
  holds them (`address.ts getAdpAddressSearchText`: "4417 Quillfeather Lane, Austin, TX", ADP's own "TX - Texas" read as
  its code), which the worker types first, then the street alone; the reference asked with "street, city, state postal
  code, country", which the worker typed as it was ("..., TX - Texas 78701, United States"). And it offers the worker
  only the suggestions that are the address (`readCurrentCandidates`: `matchesAdpNativeAddressOption`, the check its
  commit makes): a suggestion the worker chose by its words that the check refused (the street without the house's
  number, another town's street of that number) ended the lookup, and the address was typed plainly; a list without the
  address is now read with nothing offered, and the worker names its next search. As before, the City, State / Territory
  and Zip Code the chosen suggestion leaves empty are then typed from the answers, and one it filled otherwise reads
  missed (`index.ts reconcileAddressRules`). Tests: engine-adp-address "types the whole address and chooses the one
  suggestion Google gives for it", "offers the worker only the suggestions that are the address", "chooses nothing where
  no suggestion is the address".
- `native-address.ts waitForAdpAddressLookup`, from `index.ts runPreFillForm` after the country is chosen: ADP draws
  Address Line 1 read-only, "Initializing...", while its lookup starts, which it does once a country is chosen
  (`fixtures/adp/jr7-adp1-personal-blank` as loaded), and the rules skip a read-only box, so read at once the street was
  no rule and the lookup never ran (a later round typed the street plainly). With a country chosen the rules are now
  read once the box opens, at most `ADDRESS_LOOKUP_START_WAIT_MS` (5 s) later; with none, or past that, as the page is.
  Tests: engine-address "reads Address Line 1 once the lookup has started", "waits for nothing where the box is open",
  "reads the page as it is once the lookup has not started".
- `date-answer.ts adpDatePickerAnswer` (the text handler, `index.ts getFieldHandlers`): the worker answers a date year
  first ("2027-01-15": `src/background/engine/answerer.ts yearFirst`), where the reference's backend answered ADP's date
  boxes as they take one ("01/15/2027", all `normalizeAdpDateAnswer` reads), so a start-date question was left empty;
  such a date is now written MM/DD/YYYY in ADP's date picker (`input.vdl-date-time-picker__input`, whose placeholder
  reads "MM/DM/YYYY" on `fixtures/adp/jr6-questions2-blank`). Tests: engine-adp-address "writes a date the worker
  answered year first as the picker takes it", "fills ADP's start-date question with the worker's date".

iCIMS (`sites/icims`), 2026-12-09 (the gate's email was emptied by the engine's own run):

- The email gate's email and the profile's contact email are written only with an email, and only where the box holds
  another (`email-entry.ts fillIcimsEmailEntry`, `fillIcimsProfileContactEmail`): the reference wrote its registration
  email whatever it was, and the extension gave it none, so it emptied an email TailorIT's run or the person had typed. A
  box left holding an email reads filled. Test: engine-fixes "never empties iCIMS's gate email".
- 2026-12-10 (wave 2 F1: password FX1, iCIMS FX4; the lead's L3), the worker's side, no engine code: the fillers' start
  and their `getAutofillInfo`/`getUserProfile` now carry `regenerationEmail`, the job site's email (the Sign-up
  Information email, else the profile's: `src/background/engine/service.ts registrationEmail`, wired in
  `src/background/index.ts` from the vault's clear email, nothing decrypted), so the gate's email and the create-login's
  Login are the ones TailorIT's own sign-in types; the password never reaches the engine (its create-login's password
  stays '' and is typed by TailorIT's sign-in alone). And the panel's Autofill never starts the engine's own run on an
  iCIMS application frame (`service.ts contentRunsFrame`, `panel.ts`): the content run fills it, its steps by the
  engine. Tests: src/background/engine/service.test.ts "starts the filler with the job site's email", "never runs its
  own filler on an iCIMS application frame"; src/background/icims-run-worker.test.ts "iCIMS FX4".
- 2026-12-14 (the owner: "Currently autofill put the resume several on some platform(especially icims)"): the résumé
  is never uploaded again on the page an upload returned to (`resume-upload-policy.ts shouldUploadIcimsResume`'s
  `uploadedHere`, `index.ts isPageAfterUpload`): the page shows a résumé on record and its address carries iCIMS's flag
  of an upload taken (`isReadyForSecondPhase`: "uploadResume=1", "resumeSubmitted=1"), or this tab's own upload record
  names the page and the page changed since (`readPendingUploadAutofill`, `hasUploadRefreshTransition`). The upload's
  form posts the page and iCIMS reloads it to read the résumé; the reference's own continuation then filled it without
  uploading, but here the content run goes on by itself on the new document and asks a new filler to fill it (its
  memo of filled steps is the old document's), and a fill that was not the continuation uploaded again ("Replace
  Resume"), so each reload brought one more upload, up to the run's reloads and attempts on the step. The owner's
  captures show it in their addresses (`fixtures/icims/githubinc-profile`, `jr6-nyu-profile-parsed`,
  `jr6-ars-profile-address`: "&uploadResume=1&uploadResume=1", one flag for each upload's post). A résumé on record from
  before (a returning candidate's) is still replaced on a fill, as the reference replaced it on each press. Tests:
  engine-fixes "iCIMS's résumé, uploaded once (2026-12-14)".

Background tabs and unfocused windows, 2026-12-09, the owner: "every element filled and the application completed end to
end with no human, in every case, including background tabs and unfocused windows" (decision D2: only what needs no new
permission, so no `debugger` and no tab brought forward). Chrome checks a hidden page's timers once a second, and a chain
of them once a minute after five minutes hidden, so a filler's counted waits (iCIMS's twenty of 200 ms,
`getTargetOrTimeout`'s fifteen of 100 ms) took minutes there and the run's step cap stopped the filler half done; and it
sends a page without focus no focus event. By module (the values in `constants/fill/methods.ts` and
`constants/sites/adp-workforcenow.ts`):

`fill/methods`:

- `cancellation.ts cancellableDelay`, and through it `utils/delay`, `getTargetOrTimeout` and every site's delay: while
  the document is hidden, its page timer races the worker's (`hiddenWorkerTimer`: the reference's `workdayDelay` message,
  `WORKER_DELAY_MESSAGE`, which the worker answers after its time by its own timer), whichever ends first, for a wait of
  any length (one ask covers at most `WORKER_TIMED_WAIT_MAX_MS`, 30 s; a longer wait asks again for what is left). An
  answer refused or come before its time leaves the wait to the page timer; Cancel and Skip still end it at once; nothing
  is asked while the document is shown. Tests: engine-hidden-waits "ends when the worker says its time passed", "asks
  again for what is left", "leaves the wait to the page timer", "is cancelled and skipped at once", "asks the worker
  nothing while the document is shown".
- `observer.ts waitForCondition`: while the document is hidden, its condition is also read at each change of the whole
  document (where it watches no `observeTarget` already) and at each poll the worker times (at most every
  `HIDDEN_POLL_MIN_MS`, 100 ms), and its timeout is the clock's; shown again, the page's timers alone. Tests:
  engine-hidden-waits "reads its condition at each change of the whole document", "polls on the worker's timer and times
  out on the clock", "watches nothing more and asks the worker nothing while the document is shown".

`sites/myworkday`:

- `delay.ts delay` is `cancellableDelay`: the reference's own hidden path (delays of 2 s or less, on
  `*.myworkdayjobs.com` alone) is folded into it, so myworkdaysite.com and longer delays are timed too, and its end checks
  the fill's `shouldContinue` as `cancellableDelay` always did. Test: engine-hidden-waits "times Workday's delays of any
  length".

`background/handlers`:

- `workdayDelay.ts` answers every frame of the engine (the reference: `*.myworkdayjobs.com` senders alone), for a wait of
  up to `WORKER_TIMED_WAIT_MAX_MS` (the reference: 2 s). The engine's port is accepted only from a document the worker
  injected (`src/background/engine/bridge.ts`). Tests: engine-hidden-waits "answers every frame of the engine after its
  time", "refuses a wait of nothing, of more than 30 s or of no number"; engine-bundle "holds every reference handler it
  names".

`fill/crawler`:

- `utils/input.ts fillDefaultInputField` (the base fillers' typing, which most sites' text boxes go through): its blur
  is followed by a bubbling, composed `focusout` where the blur sent none (`blurInput`), so React 17 and later, whose
  `onBlur` is the focusout its root hears, and a widget that takes its value once it is left, hear the field left. A page
  with focus, or the run's focus emulation (`src/dom/focus-emulation.ts`), sends its own, and gets nothing more. Tests:
  engine-fixes "sends the focusout Chrome withholds from a page without focus"; `src/dom/engine-blur.browser.test.ts`
  (a React 19 input's `onBlur`, called once with focus and once without).

`sites/adp-workforcenow`:

- `native-address.ts selectAdpNativeAddress` (ADP's Google address lookup): its waits for the page's focus share
  `ADDRESS_FOCUS_WAIT_MS`, 5 s on the clock, where the reference waited as long as the run let it (its step cap, six
  minutes); past it the lookup answers `unavailable`, and the address's fields but the County, which only the lookup
  fills, are typed plainly (`index.ts reconcileAddressRules` hands them to `fillRegularFields`), as where the lookup's
  box cannot be focused. Tests:
  engine-fixes "waits at most 5 s in all for ADP's address lookup to have focus", "shares that wait between the lookup's
  restarts".

`entries`:

- 2026-12-10 (wave 2, wave 1's note on the driver): `entries/content.ts`'s own waits while it enters an application
  (`wait`: for a site's control to be drawn, for the application its press draws to load) are `driverWait`
  (`driver/fill-end.ts`): the page's timer, and while the document is hidden the worker's too (`hiddenWorkerTimer`),
  whichever ends first; shown, the page's timer alone, as before. It is not `cancellableDelay`: a fill may begin while
  `enter` waits, and that fill's Cancel or Skip neither ends the wait nor is taken by it. Tests: engine-driver "ends on
  the worker's answer while the document is hidden", "asks the worker nothing while the document is shown", "is never
  ended by a fill's Cancel or Skip".

A fill its filler ended itself, 2026-12-10 (wave 2; the owner: "sometimes myworkday", the next step not filled by itself
after a page turn, with Next and After page turn on Auto):

`driver`, `entries`:

- `entries/content.ts start` reads how a filler's run ended with `driver/fill-end.ts fillEnd`. The reference's
  `CancelledError` that nobody asked for (no `cancel` came: the filler's own check of the page, Workday's step ownership
  once its progress bar shows another step, `captureSiteFillOwnership`; iCIMS's and Oracle's once their page changed
  under them) is the outcome `moved`. A stop asked (`cancel`: the person's Cancel, the run's own stop at its cap, the
  extension gone) stays `cancelled`, whatever the filler threw then; anything else it threw is `failed`. The driver read
  every `CancelledError` as `cancelled`, so the extension's run ended as at the person's Stop and no later page was
  filled; the reference itself started a new fill on the new step (its pagination observer), which the run now does
  ("Steps of a run" 4). Tests: engine-driver "is 'moved' for the filler's own end nobody asked for", "reads a fill its
  own page check ended", "is the driver's own reading of every end"; `src/background/engine/service.test.ts` "says a
  content run's step 'moved'"; `src/content/engine-once.browser.test.ts` "follows the step the page shows when the
  filler ended its own fill", "stops at once at the person's Cancel the worker told the filler".

A number box, 2026-12-11, the owner's Ashby report (Chrome's console on an Ashby application: 'The specified value
"undefined" cannot be parsed, or is out of range', and the same for "About 30%"):

- `fill/methods/dom.ts fillInputTextField` (the base fillers' text boxes): no value (`undefined`, `null`) is nothing to
  fill, and a number box (`<input type="number">`) is given a number only (`PLAIN_NUMBER`, the HTML's valid
  floating-point number); anything else is refused (`false`) before any value is assigned, its probe copy included. The
  reference assigned the value to the probe copy first, so `undefined` reached it as the text "undefined" (and a text box
  could be typed "undefined"). Test: engine-fixes "gives the shared fill nothing to write for no value, and no words for
  a number box".
- `sites/ashby/operations.ts fillInputTextField`: the same for Ashby's own text boxes; a number box's answer that is not
  a number is a `FillError` before any value is assigned (the reference assigned it to a probe copy, then refused it, so
  Chrome warned first). On the worker's side, Ashby's number box, which Ashby sends as a text rule described "number", is
  planned as a number (`src/background/engine/answerer.ts numberFormatOf`, `NUMBER_MARKER`), so the AI is asked for one
  number; an answer that is still not one is never sent (the log's `engine.answer-not-a-number`), and the row reads
  missed. Tests: engine-fixes "refuses words in Ashby's number box before any value is written"; answerer.test "reads
  Ashby's number box as one, and never sends a number box words it cannot parse".

Workable's Education and Experience editors (`sites/workable.ts`, `sites/workable/operations.ts`), 2026-12-11, the
owner's report: Submit answered "You have unsaved changes. Please save them, in order to proceed.", which Workable says
while an entry's editor is open (data-ui=editor, its Update data-ui=save-section and Cancel data-ui=cancel-section on
`fixtures/workable/labella-education-editor.html`):

- `operations.ts preclickAddButtons` opens each section's editor before the rules are read, as the reference did, and
  now remembers the sections whose editor its own "+ Add" opened (`editorsOpenedByFill`; an editor the person had open is
  never one). Where the answers hold no entry for such a section, `workable.ts fillEducationAndEmployment` presses that
  editor's Cancel (`closeUnusedEducationEditor`, `closeUnusedExperienceEditor`); nothing was written to it. The
  reference left it open, so a profile with no education or no experience stopped Submit. An editor the fill put an
  entry in (`addEducation`, `addExperience`) is never closed so.
- An entry with a field the fill could not write (a month box given a year alone, an end date of "now" without "I
  currently work here") is still saved, and the next entries are added; that field's row reads missed, and the section
  missed. The reference left the editor open and added no more entries. An entry Workable refuses to save (a required
  field empty) stays open, as before, for the person to finish; its row reads missed.
- Nothing is pressed after Stop: the Cancel, as every press of the section, goes through `withSkip`, which checks first.
  Tests: engine-fixes "closes the editor it opened for a section the answers hold no entry for", "saves an entry with a
  field it could not write, and adds the next", "leaves an entry Workable will not save in its editor, for the person",
  "presses nothing once the person has stopped"; `src/adapters/workable/engine-editors.browser.test.ts` (the capture's
  own buttons).
- 2026-12-14 (the owner: "worable has some error when auto-fill is finished. when it is finished, I can't submit"): the
  editors the fill's "+ Add" opened before the rules were read, and that hold no entry of it, are closed when the fill
  ends before its entries (`workable.ts closeEditorsLeftUnused`, called where `doFillForm` returns for a form not ready
  to read or for the answers' request refused, the worker's error status, and where the fill throws): the reference left
  them open there, and Submit refused again with "You have unsaved changes". Never after the person's Stop. An editor
  whose "+ Add" the fill pressed is the fill's even where its fields came after the wait for them
  (`operations.ts preclickAddButtons`). Tests: engine-fixes "Workable's editors the fill opened, closed when it ends
  early (2026-12-14)"; `engine-editors.browser.test.ts` "still closes an editor its "+ Add" opened whose fields came
  after its wait". On the content side, beside it (docs/ARCHITECTURE.md "The owner's reports of 2026-12-14: a résumé
  uploaded once, and Workable's Submit"): TailorIT's own fill after the engine's puts no file in but a cover letter
  (which the engine is never given), and Workable's adapter reads a drop zone showing a file as holding it.

Workday's skills (`sites/myworkday`, `fill/methods/same-skill.ts`), 2026-12-16, the owner: "You should use skills
and soft skills in resume. Currently there is some skills that is not mentioned on skills on my resume on workday.
Double check it and fix it", then "You don't need to write 30 all. you should use only skills in resume". The skills
the worker gives are the run's resume's Skills and Soft Skills sections' (TailorIT's facts); the box now ends holding
them alone:

- `operations.ts fillSkills` removes every pill that is none of the resume's skills (`removeWorkdaySkillsNotIn`) before
  its search, and again after it, for a suggestion Workday drew late or a result its search committed by itself. A pill
  that is one of them stays (none is removed to be added again). The removal reads the pills again after each one, as
  Workday draws its list again on a removal: the reference clicked every delete mark of the list it had read once, and
  those of a list drawn again were no longer the page's, so Workday's own skills (from the résumé it read) stayed. It
  stops when none is left, at a pill that does not go, or after `MAX_SKILL_REMOVAL_COUNT` (100). Tests:
  `src/adapters/workday/engine-skills.browser.test.ts`.
- A result is chosen, and a pill counted, only where it is the resume's skill itself (`same-skill.ts isSameSkill`,
  `pickSameSkillOption`: the same words, case, spaces and Workday's "(Suggested)" aside; the same name with a note in
  brackets, "Python (Programming Language)"; or a name with its own abbreviation, "Amazon Web Services (AWS)" for AWS),
  the result of the same name first. Never one that contains it or is contained in it ("Microsoft SQL Server" for
  SQL), nor a near spelling: the reference took the best fuzzy result (`findBestWorkdaySearchOption`), so a skill could
  add another. A skill no result is stays out, and the Skills row reads missed, as before. Tests:
  `test/engine-workday-skills.test.ts`.
- 2026-12-17, the owner, with the resume's skills and the box Workday showed ("Docker" first, then "Docker (Software)";
  "Terraform", then "Terraform (Software)"): "these are skills on my resume, and skills filled on workday / Find the
  issue and fix it as well". Whether a skill shows already reads each pill's name (`getSelectedSkillNames`: Workday's
  label for the item, as the removal reads it), never the pill's whole text, which may hold words no one sees beside
  the name; the reference read the whole text. And the removal also takes out a pill that is only skills a pill
  before it is already, so each skill shows once, the first pill showing it kept. Tests:
  `src/adapters/workday/engine-skills.browser.test.ts`.

Paylocity's personal address (`sites/paylocity`, `sites/address-client-search.ts`), 2026-12-16, the owner, with a
screenshot of Address Line 1 empty and the home city and state in Address Line 2: "my profile has Address1, and
Address2 is empty. But as you can see the screenshot. it is not exactly filled. This is occured on paylocity. Fix it",
then, with the reference's own run (the street and city typed in Address Line 1, the address chosen from Paylocity's
list): "You can refer this image and refer-source code that i've already shared before".

- `address-client-search.ts resolveAddressClientSearch` names, in its first request, the longest search the filler
  types (`max_query_length`) and, where the filler gives them, the address's street and city (`address`). The
  reference's backend chose a search within the length itself; the worker searched the whole address first (street,
  city, state, postal code and country), past Paylocity's 40 characters (`PAYLOCITY_LOCATION_MAX_LENGTH`), so the
  lookup ended at once ("invalid-search") and Address Line 1 stayed empty. The worker now types "<street>, <city>",
  then the street alone, and never a search longer than the filler types (`src/background/engine/search.ts
  clientSearchTerms`). ADP's lookup names no address (its 256 characters held its searches already). Tests:
  `search.test.ts` "searches an address as the reference did, its street and city first, never past the filler's
  length"; `test/engine-paylocity-address.test.ts`.
- `paylocity/address-search-dom.ts fillPaylocityAddressWithClientSearch` offers the worker only the suggestions that
  are the person's address (`address-client-search.ts matchesPaylocityAddressCandidate`: "<street>, <city>, <ST>
  <zip>" with the same street, number and unit, by `adp-workforcenow/address.ts isSameStreetAddress`, the same city, the
  same state and the same five-digit zip), as ADP's lookup does since 2026-12-11. A list without it is read with nothing
  offered, and the worker names its next search. Tests: `src/adapters/paylocity/engine-address.browser.test.ts` "types
  the street and city, as the reference did, and chooses the person's address among the neighbours", "never chooses a
  suggestion that is not the person's address, offering the worker none of them"; `test/engine-paylocity-address.test.ts`.
- `paylocity.ts fillRegularFields` empties Address Line 2 before the address is written where it holds the person's
  home place alone (city, state, zip and country, in any order: `isPaylocityHomePlaceText`) and the profile has no
  second line (`paylocity/operations.ts clearPaylocityStrayAddressLine2`). Paylocity, or a run before, had put "Austin,
  TX" there; the reference's fill left a box it had no answer for as it was. A Line 2 with anything else in it is the
  person's, and kept. Tests: `engine-address.browser.test.ts` "is emptied where the profile has no second line, and any
  second line is kept", "is emptied before the filler writes the address"; `engine-paylocity-address.test.ts` "reads the
  city, state, postal code and country as the home place, any other words as a second line".

The skills box and each job's description under the person's Advanced settings (`fill/methods/fill-when.ts`;
docs/SPEC-AMENDMENTS.md §64), 2026-12-16, the owner: "user can set on extension advanced settings: 1. workday - workday
apply method: manually, autofill on workday - when skills input is filled by tailorit autofill: always(if exists,
refilled), if empty, if empty and only required, leave - when each job description is filledby tailorit autofill:
always(if exists, refilled), if empty, if empty and only required, leave 2. ultipro/oraclecloud - ...". The worker
names the choices for Workday, UltiPro and Oracle Cloud in the autofill information (`fillWhen`) and in its answers
(`fill_when`); `store/autofill-info.ts` and `answer.ts initUserData` hand them to `setFillChoices`. None named, or a
value not one of them, reads as Always, the reference's own fill. A choice is Always (write, replacing what the box
holds), Only when empty, Only when empty and required, or Never (`fillsWhen`); under Never the worker gives neither the
skills nor the descriptions at all (`src/core/profile/resume-summaries.ts fillChoicesProfile`).

- Workday: `myworkday/operations.ts workdaySkillsWritable` reads the skills box's pills and whether its field is
  required (`rules.ts isWorkdaySectionRequired`, the rule's own reading); the skills task ends at once where the
  choice keeps the box (`skills:left-by-setting`). Workday's My Experience is emptied and built again on each fill
  (`preclickAddButtons` deletes every job's row): `holdEmploymentDescriptions` reads each row's title, company and
  description before that, unless Always, and `answer.ts descriptionPlan` writes a held description back into its
  job's new row where the choice keeps the box (`heldDescriptionOf`: the title and company, spaces and case aside, of
  one row alone), and leaves the row's box empty where it held none. A row's other fields are never the choice's.
- UltiPro: `ultipro/index.ts fillEduOrExpFields` asks `descriptionPlan` of a job's fields; `operations.ts fillSkills`
  ends where `skillsPanelWritable` keeps the panel (its selected skills, its title's `*` or required mark), and under
  Always removes, after Edit, each selected skill that is none of the resume's (`removeSkillsNotIn`, the editor's
  remove button). The reference added the resume's skills beside the ones there.
- Oracle Cloud: `oraclecloud/index.ts` leaves the Skills block where `oracleSkillsWritable` keeps it (a skill tile
  drawn, or the block not required) and logs `profile-item:skills-left-by-setting`. Its Always adds the resume's
  skills as before and removes none (no capture of its delete control).

Tests: `test/engine-fill-when.test.ts`; `src/adapters/workday/engine-skills.browser.test.ts` "the skills box and each
job's description under the Advanced settings (2026-12-16)".

On the worker's side (`src/background/engine`), beside these: the autofill information carries the job site's email
as the reference's `regenerationEmail` (the Sign-up Information email, else the profile's; none where the worker gives
no way to read it: `structured.ts jobSiteEmail`, `handlers.ts`), which iCIMS's gate and Create a login, and the
sign-in forms of ADP, Brassring, Dayforce, JobDiva, Paycom and SuccessFactors read; ADP's e-signature box is planned
under its own words and its name box as an electronic signature (`answerer.ts plannedLabel`); a salary block's pay basis
is planned before its amount, which is then asked in it ("Pay basis: Annually" among its facts), with Annually where
the planner chooses none; and a reference instruction's number layout and pay units become the planner's (a number box
asks the AI for one number, an amount of money where it asks pay; "period is Monthly" and "Currency is US Dollar" are
the field's facts; "120k" is written 120000 and "1.2M" 1200000: `format.ts amountText`). 2026-12-10 (wave 2): a content
run's step whose filler ended itself reads `moved` on `engine/poll` (`service.ts stepStateOf`); and `engine/fill` names
the step (its signature), so a fill of the same run's step before, still held for the frame (its driver still ending
it after the run gave it up at its cap), is told to stop and answered `busy`, never polled as the new step's
(`service.ts fillStep`).

What the reference's background did that the engine's did not, 2026-12-10 (the audit of 2026-12-10, its gaps against
the reference; no new permission):

`background/handlers`, `background`:

- `resolveCapturedMetaCareersLocation.ts` (S4-01) is bundled and registered (`entries/background.ts`): Meta Careers'
  filler asked it for the "Current location" and nothing answered, so the field was left empty on every run. It takes
  and reads the frame's capture of Meta's own city search (`prepareMetaCareersLocationCapture`, the typeahead POST to
  `/ajax/typeahead/global_cities.php`) as the reference's did, from the capture session held in the same bundle. Where
  the reference then handed that search to its backend (`fetchResolveAutofillOperation`), which made it again with the
  page's cookies and chose a city, the asking frame makes it again itself, in its main world, only to the page's own
  origin, with the captured form and headers and the page's cookies (`meta-careers-location-resolve.ts
  replayMetaCareersLocationSearchInMainWorld`, `META_CAREERS_LOCATION_REPLAY_TIMEOUT_MS`, `..._MAX_BYTES`: its answer
  read through its stream, its bytes counted as they come, and the read cancelled once they pass the cap; 2026-12-10,
  the audit's review, D-6: it was read whole first, its size then counted in UTF-16 units), and the worker reads the
  cities of Meta's answer (`readMetaCareersCityOptions`: its `for (;;);` prefix cut, each entry's text) and chooses the
  place searched (`chooseMetaCareersCity`: the one that reads the same; else, of those named as its city, one that
  names its state or its country too and no other state or country, the one naming most of them; a place of its city
  alone takes the one city of that name Meta answered; else none). Each part is compared without case, accents, dots or
  apostrophes, a state's code as its name ("IL" as Illinois: `constants/general.ts STATE_MAP`), a city's or a country's
  other name as its own (`META_CAREERS_CITY_ALIASES`: Bangalore for Bengaluru, matched through its state Karnataka;
  `META_CAREERS_COUNTRY_ALIASES`: UK, USA). 2026-12-10 (the audit's review, D-2): it took a city of the same name in
  another state or country ("Springfield, Missouri" for "Springfield, Illinois, United States"), else Meta's first
  answer. It answers `SELECT_OPTIONS` with that city, `RETURN_EMPTY` where Meta named none of the place (the field is
  left for the person), `RETRYABLE_FAILURE` where no capture or no answer came, as the reference's backend answered;
  the filler then presses that city in Meta's list. Tests: engine-bundle "resolves Meta Careers' current location from
  the search its page made, made again in that frame"; engine-fixes "chooses Meta Careers' current location from a
  global_cities.php answer, its for (;;); prefix and all", "chooses no city of Meta's answer that is another place than
  the person's, leaving the field to the person", "answers the captured search with the city chosen, as the
  reference's backend answered, and says when it failed". Not checked on a live page: the
  shape of Meta's answer (an entry's `text`, `title`, `name` or `label`, in its `payload`) is read from the reference's
  capture code, as no recording of it is kept.

`platform`:

- `chrome-background.ts getAllFrames` (S4-03) names each child frame's parent where it can be known: each frame also
  answers its ancestors' origins (`location.ancestorOrigins`), and its parent is the one frame one level up whose own
  ancestors are the rest and whose origin is the first; where none or more than one is (frames alike, an origin Chrome
  hides), frame 0, as it said for every child frame before. An iCIMS packet an employer's page embeds through iCIMS's
  job frame thus finds its application (`getIcimsAutofillApplication`), where it found none and the iCIMS filler
  filled nothing there; the iCIMS continuation's frame checks read the same parents. Test: engine-bundle "finds an
  employer-embedded iCIMS packet's application, its parent read from its ancestors' origins".

A filler's own fill of its next page, and JobScore's résumé import, 2026-12-10 (the same audit: S3-02, and S1-04 =
S4-02 = S7-01):

`driver`, `entries`, `sites/native-questionnaire`:

- `driver/self-fill.ts createSelfFills` (S3-02), which `entries/content.ts` puts on every filler it makes (the keeper's
  `make`): a filler's `fillForm` called while the driver runs no fill (ADP's tax-credit screening after the person's
  Next, Walton's and Apple's next step, a native questionnaire's continuation) first asks the worker whether it goes on
  with the person's run (`self-start`, with the frame's probe; `SELF_START_WAIT_MS`). Adopted (`adopt`, with what a
  `start` gives), it runs as that run (`entries/content.ts runFill`, which `start` shares): its progress and end are
  reported, the tab's Cancel and Skip reach it, and its `getGptResults` is answered. Answered too late, or after a fill
  of the driver's own began meanwhile (the person's press), it does not run, and a run opened for it ends
  (`not-supported`). The reference's helper app let such a fill run at any time and its background answered it; here
  nothing answered once the press's run ended, so ADP's next page had only its SSN typed. `wake` has the driver make
  its filler at once (`keeper.get()`), on a page the worker gives the driver to by itself (below), where the filler's
  constructor resumes what it began on the page before. Tests: engine-driver "posts self-start for a fill the driver
  did not start, and runs it as the run the worker adopts it as", "passes the driver's own fill, and a fill begun inside
  one, through untouched", "is the driver's own handling of every filler it makes (entries/content.ts)".
- Refused, or not answered within `SELF_START_WAIT_MS` (2026-12-10, the audit's review, B-1), such a fill runs nothing
  at all: before, it went on with no run behind it (no report, no Stop reaching it), under After page turn Manual and
  after a Stop too, and JobCredits typed the person's Social Security number before its answers were refused. The driver
  then drops what the filler armed to fill its next page by itself (`drop`: the filler's `dropContinuation`), so the
  next Next asks nothing again; a second fill of its own begun while one is asked about runs nothing either. The
  driver's `cancel` with no fill going on (the worker's cancel reaches every frame of the tab: the person's Stop or
  Cancel after the run ended, the agent letting the tab go) drops the same, and each filler's own `cancel` (a run's
  stop) does too: the questionnaires' saved continuation, its in-page watch and its Next's arming
  (`continuationActive`); ADP's tax-credit watch for its next page; Apple's Continue listener; iCIMS's step and sign-in
  continuations (in the worker too) and its job detail's. Tests: engine-driver "drops a fill the worker refuses: nothing
  of it runs, and its filler's armed continuation goes", "drops a fill nothing can be asked about (no port), and one
  begun while another is asked about", "drops a fill not answered within SELF_START_WAIT_MS, and ends the worker's run
  answered too late, or overtaken by the driver's own fill", "has every filler that fills its next page by itself drop
  what it armed for it (dropContinuation)"; `src/content/engine-self-start.browser.test.ts` (the engine's own
  JobCredits filler, its continuation going on by itself: refused or unanswered, its Social Security number boxes stay
  empty and nothing is asked of the worker; Apple's Continue listener dropped on a refusal or a Stop).
- `wake` makes only a filler that goes on by itself on a new page (2026-12-10, the audit's review, B-6:
  `NativeQuestionnaire.continuesOnNextPage`, read through `fill/crawler/factory.ts continuesOnNextPage`; the probe's
  `continues` says it to the worker), so no other site's filler does its page-load work (Phenom's layout style,
  GoHire's page watch, iCIMS's continuations) on pages the person browses after a run. Test: engine-self-start "has
  only the questionnaires go on by themselves on a new page".
- `sites/native-questionnaire/readiness.ts isSidebarReady` (S3-02): ready once the frame's driver is there and runs no
  fill (`driver/presence.ts driverIdle`). The reference waited for its sidebar (`#tailorit-helper-plugin` >
  `#tailorit-helper-root`) and for the listener-ready mark its start hook set (`markAutofillListenerReady`); neither
  exists here, so `restoreContinuation` waited its 120 s and dropped every continuation. A fill of the driver's own
  begun meanwhile clears the continuation (`restoring`), so the page is never filled twice. Test: engine-driver "is
  ready once the driver is there and runs no fill of its own, never on the reference's sidebar".

`sites/jobscore`, `background/handlers`:

- `sites/jobscore/index.ts doFillForm` (S1-04, S7-01): a page whose résumé section offers only JobScore's import link
  (`getJobScoreResumeEntry`) no longer opens the import (`openJobScoreResumeFlow`): the résumé is a required field
  marked missed, the person's, and the rest of the form is filled at once. The reference opened the import in a new tab
  in front, where its helper app uploaded the résumé and went on with the application in that tab, leaving this one
  unfilled. Here nothing drives that tab (`observeJobScoreResumeFlow` has no caller), the owner's D2 brings no tab
  forward, and the extension's run, the agent and the queue follow the tab they began in: the fill waited 120 s and
  failed, the résumé never attached, the tab left open. The import is not done in the application's own tab either.
  Test: engine-fixes "leaves the résumé to the person where JobScore offers only its import, and fills the rest at
  once".
- `jobscoreResumeFlow.ts` (S4-02), should anything still begin the import: its tab opens in the background (`active:
  false`), in the window of the tab that opened it (the sender's `windowId`, else the opener's), and closes when the
  opener cancels the flow (`closeTab`). The reference opened it in front, in the window last focused, and never closed
  it. Test: engine-fixes "opens JobScore's import tab in the background, in its opener's window, and closes it with its
  flow". No run reaches that open (2026-12-10, the audit's review, D-1): only the page bundle's `resume-flow.ts` asks
  for it (`openJobScoreResumeFlow`, `observeJobScoreResumeFlow`), nothing calls either, and the built page bundle holds
  no message of its name; the worker answers the handler only for the engine's own ports. Test: engine-bundle "asks
  the worker for no JobScore import tab".

On the worker's side, for the same audit: a fill's rules lose their placeholder options before the planner reads them
(S6-05: `handlers.ts getGptResults`, `withoutPlaceholderOptions`, the reference's `sanitizeAutofillRequestOptions` with
its default list, `PLACEHOLDER_OPTIONS`; a checkbox left with no option offers its label, as the reference's
`withCheckboxTitleOption` did), so a select whose only option is "Select option" is asked as having none and the
planner's own placeholder list holds every phrase of the reference's (`vocab/curated/placeholders.json`); the sender
the reference's handlers read is the tab with its window and its top address, as Chrome's was (S4-05: `bridge.ts`
`EngineFrom.windowId`, `tabUrl`, from the port's sender; `handlers.ts senderOf`), but Dayforce's policy links are
not opened with it: `openDayforcePolicyTab` refuses every open (2026-12-10, the audit's review, D-1), as it did before
S4-05 for want of a window, since a fill never opens a tab or crosses to another site by itself, and the Dayforce filler
leaves the account's agreement box for the person (it opened Dayforce's privacy and terms pages on www.dayforce.com
in two new tabs and then ticked the box). The window and the top address are the port's, read once at its connect and
not for each message (the audit's review, D-7): of the handlers that read them, the window's one reader opens a tab no
run reaches (JobScore's import), and the top address's readers (`getCurrentTabUrl`, Oracle's empty-timeline recovery,
iCIMS's two continuations) refuse on a stale one or compare it with itself, as `handlers.test.ts` "is read for its
window and top address only by the handlers checked for a stale one" keeps them. The reference's iCIMS continuation is
resumed only by the run that armed it (S4-06: `handlers.ts tabContinuation`; the reference also forgot one at the
person's own navigation, which the stand-in never reports), so one armed earlier is never resumed beside the run's own
fill now that a packet frame's peek sees the tab's iCIMS address; and `getSiteRules` answers null (S6-06, below).
Tests: `src/background/engine/handlers.test.ts` "a fill's rules, as the reference's background sent them (S6-05)",
"the reference's handlers' sender (S4-05)", "the reference's iCIMS continuation (S4-06)";
`src/background/engine/bridge.test.ts` "says where a request came from with the tab's window and top address, as Chrome
gave them with the port"; engine-bundle "refuses to open Dayforce's policy links, with or without the tab's window",
"asks the worker for no JobScore import tab".

On the worker's side, for S3-02 and S3-01 (`src/background/engine/service.ts`, `bridge.ts`): after an engine-own run
(the panel's press) ends in a frame as `done`, `moved` or `failed`, while the tab may go on by itself (`mayGoOn`,
`engineMayGoOn`: After page turn Auto as the settings act there for the run's application, the tab's newest run no dry
run, and, since the audit's review (B-12), no Submit armed in the tab within `SUBMIT_ARM_MS`, as a page turn's fill
goes on only then) and with no Stop or Cancel on the tab since the run began (B-7: `RunEntry.stops`, so a Stop heard
before the run's own end leaves no while), the frame lingers for `ENGINE_LINGER_MS` (10 minutes, ADP's own watch for
its next page). A `self-start` from a document the linger holds, of its site and origin, on no frame a content run
fills (an iCIMS application's) and with no run there now, is answered with a run begun as the press begins one
(`selfStart`), whose answers, files and reports are that run's, reported to the panel once its driver says it
started; any other is refused, and the fill does not run (B-1, above). Since the audit's review:
- (B-4) the run is begun under the application key of the run it goes on from (the linger's `Carried`), so run/begin
  reads the job chosen for that application and the posting's AI policy under it, and it carries that run's `noAi`,
  `payWithheld` and lookup (the job and posting it named; within one token, `generation`), never loosened by what the
  next page's own address reads: a posting that forbids AI, filled from the profile only, gets no AI on its next pages
  either. A stricter read of the next page stands, and a job the person chose for the application since is theirs.
  2026-12-10 (B-4's follow-up): the run record's job id follows the carried lookup too (`runs.noteAttached`), so a
  Submit heard after the worker was stopped is the carried job's; the panel's job card and the job's known questions
  on that page are still what run/begin read of the next page's own address.
- (B-2) the person's press wins: no self-start is adopted while a press is begun on the tab (`pressing`) or a run holds
  the frame; a press's begin waits for a self-start's begin in flight on the frame (`selfBegins`), which then sees the
  press and is declined (`openEntry`'s `commit`, asked right before the entry is held), as run/begin's `runs.create`
  replaces every other run record of the frame.
- (B-3) TailorIT's own content run in a frame (its `run/begin`: `contentRuns`, which also waits for a self-start's begin
  in flight there; its `engine/attach`; its steps) ends the frame's linger, and nothing is adopted in its document.
  2026-12-10 (the audit's B-3, the other order): a fill adopted in that document already stops there (`holdForContent`:
  its driver told to cancel it, its entry gone), so the frame is no longer the engine's (`owns`), the panel's Cancel
  sends the content run its `run/cancel`, and nothing more of the adopted run is answered or reported.
- (B-9, 2026-12-10) an adopted fill's run is begun on a run/begin budget of its own (`EngineServiceDeps.begin`'s
  `adopted`; `src/background/run-begin.ts runBeginKey`: `<tab>/self` beside the person's `<tab>/`, both forgotten with
  the tab), so a filler's own pages never leave the person's press `rate_limited` (`RUN_BEGIN_LIMIT`, six a minute).
- (B-12, 2026-12-10) a tab Chrome replaced with another (`tabs.onReplaced`: `src/platform/types.ts`, `chrome.ts`,
  `src/background/index.ts`) is forgotten as a closed one is (`forgetTab`, and its reads of a Submit's next page:
  `engine-confirm.ts forgetTab`); nothing of it moves to the tab shown in its place. 2026-12-11: and everything else
  the worker keeps for that tab goes as at a closed tab (`index.ts forgetClosedTab`: Chrome sends no `onRemoved` for
  the id it retired).
Within the same while, the same site's next document in the tab's top frame (on the run's origin, read as the tab
loads: `pageLoaded`) is given the driver (`claimFrame`: its injection recorded, so its port is accepted) and told to
`wake`, so a filler's continuation kept in the page's session storage resumes there: only where the run's filler goes
on by itself on a new page (B-6, the probe's `continues`), never while a press is begun there, and never in a private
tab (B-12). A dry run's press begins no engine-own run, so nothing lingers from it. Lingers and stops are kept in the
worker's memory only (B-8): a worker Chrome stopped holds none, and nothing is adopted. Tests:
`src/background/engine/service.test.ts` "the engine service: a filler's own fill of its next page" (since the review:
"has the page run nothing of a fill refused under Manual, after a Stop, past the while", "carries the run's AI policy,
pay withheld, job and application to the fill it adopts after it", "keeps the next page's own read where it is
stricter, a job the person chose since, and no lookup of another token", "declines a self-start a press overtakes while
it is begun, the press beginning after it", "refuses a self-start while a press is begun on the tab", "adopts nothing
in a frame TailorIT's own content run holds, and its begin waits for one being adopted", "stops a fill adopted in the
document TailorIT's own content run begins in, so the panel's Cancel reaches both" (B-3, the other order), "begins the
fills it adopts on a run/begin budget of their own, so the person's press is never rate_limited by them" (B-9), "leaves
no while after a run the person stopped before its end was heard", "gives no next page the driver for a filler that
does not go on by itself, nor in a private tab", "goes on by itself only under After page turn Auto, after no dry run,
and no Submit within SUBMIT_ARM_MS"); `tab-replaced.test.ts` "forgets the tab replaced as a closed one, and gives the
tab shown in its place nothing of it" (B-12); `bridge.test.ts` "answers a frame's self-start with the run the service
adopts it as, which the tab's Cancel then reaches" (its run-less frames hear the Cancel too, uncounted), "refuses a
self-start with no run where the service refuses it, or has no way to adopt one", "wakes a frame's driver, its filler
made at once; never one it holds no port of", "tells the top frame of a Cancel while it waits to enter, and only then
counts it". And the
panel's press starts no claimed top frame whose filler only hands the fill to a claimed subframe (S3-01,
`topForwardsToChild`: GoHire's posting with its app.gohire.io/widget/ frame, JobScore's page with its OFCCP frame); its
run waited out the reference's handshake timers with nothing to fill. Test: service.test "the engine service: a top
frame that hands its fill to a subframe".

The confirmation of a Submit, 2026-12-10 (the audit of 2026-12-10, its gaps against the reference: S2-01 = S5-02,
S2-02 (b), S2-03):

`driver`, `entries`:

- `driver/confirm.ts confirmSubmission` (S2-01 = S5-02), run by the driver's new command `confirm` (`entries/content.ts`,
  answered by an event `confirm` with `{ ruleId }` alone): in the document a tab loaded after a Submit the engine's
  rules armed, it reads the site's success rules against the armed address (`findCompletionMatches`, as the
  reference's `resumeAtsSubmission` did in the document its `ats-job-applied-click` carried the submission to; Jacobs'
  page after submitting by its address, `/en_US/careers/Success` for the review's own `jobId`: `JACOBS_URL_CONFIRM_RULE`,
  the reference's address confirm without its `ti_id` condition), at once, at `CONFIRM_READ_DELAYS_MS` and as the page
  changes (a MutationObserver), for `CONFIRM_WATCH_MS` (10 s), and answers the first matching rule's id. It answers
  none while the site's submission errors show (`ATS_SUBMISSION_RULES[site].errors`; 2026-12-10, the audit's review,
  C-11: errors new since the document's first reading began, below), for a name with no rules (C-12: nor for
  SuccessFactors), or for an armed address that is none. The reference carried its armed submission across documents
  in its background; the driver's own watch (`signs`, `routeConfirms`) reads only the document that armed it, so a
  confirmation that loaded as a new document (a company's career page, Taleo Business Edition, JobScore, CATS,
  HiringThing, Gusto, Jacobs) was never read. Tests: `src/content/engine-nav.browser.test.ts` "the page after a
  Submit, a new document, read by the engine's rules (driver/confirm.ts, S2-01)": "answers the site's success rule that
  matches, drawn at once or later", "confirms Jacobs' page after submitting by its address, for the review's own job
  alone", "answers nothing for another page, a name no rule has, an address that is none, or while the site's errors
  show"; its values (and S2-03's rule id) in `constants/driver.ts` and `constants/core.ts`: engine-fixes "defines the
  constant values added since v4.0 in constants/, as they were, and nowhere else".
- `driver/navigation.ts createNavigation` gives the extension's run two more reads: `site` (S2-01: the name the
  submission rules give the frame's site, `submissionSiteNow`), which the content script's arm carries to the worker,
  and `readsSuccess` (S2-02 (b): `submissionReadsSuccess`, whether that site has a success rule that reads its pages,
  an element or an address, rather than its network alone or none: BrassRing's, Oracle's and HRMDirect's rules are the
  network's alone, Teamtailor's and UltiPro's name none), which tells the run's wait after a Submit that nothing seen
  is nothing the extension could read (`src/content/runtime.ts successUnread`): the panel then says to check the page,
  never to submit again (`submit-unread`). Tests: engine-nav.browser.test "the site the engine's rules name, and whether
  they read a success in the page", "whether the engine's rules read a site's success in its pages (navigation.ts
  submissionReadsSuccess, S2-02 (b))"; `src/content/submit-unread.browser.test.ts`.

`sites`, `core`:

- `sites/ats-submission-rules.ts` RippleHire's success gains `MPHASIS_THANK_YOU_ROUTE_RULE` (S2-03,
  `core/mphasis-ripplehire-submission.ts matchesMphasisThankYouRoute`), a rule of the address alone: on
  `mphasis.ripplehire.com/candidate/`, the address's hash moved from the armed `#apply/job/<n>` to `#thankyou/id/<m>`,
  the rest of the address unchanged, is a success. The reference read Mphasis's submission from its network receipt
  (`MPHASIS_RECEIPT_RULE`, network-only, and `matchesMphasisReceiptRoute`, which also asks the receipt's `ti_id` and
  token), which nothing here reads; the route alone is the same move the page makes. Tests: engine-nav.browser.test
  "Mphasis's thank-you route on RippleHire, its success by address alone (S2-03)".

On the worker's side (S2-01): the content script's arm names the engine's site where the engine owned the frame
(`submit/armed`'s `engineSite`; `src/background/submissions.ts` keeps the armed address in the worker's memory alone,
beside the arm). When the tab's next document of the armed origin, in its top frame or in a frame of that origin within
it (JobScore's OFCCP frame), has loaded within the confirmation window (`CONFIRMATION_PAGE_MS`),
`src/background/engine-confirm.ts` asks the engine there (`bridge.ts confirm`: injected through the bridge, where
`engineMayEnter` allows it, each document once), and a rule's id it answers is taken as the page after submitting by
the path every confirmation takes (`submissions.ts engineConfirmed`, then `take`: Applied, the popup, the agent and the
Queue). Tests: `src/background/engine-confirm.test.ts`; `src/background/submissions.test.ts` "a Submit armed where the
engine owned the frame: its page after submitting, a new document (S2-01)"; `src/background/engine/bridge.test.ts`
"injects one document and asks it to read the page after a Submit: the rule's id it answers, nothing else", "answers
null for no match, an answer of another shape, a frame the engine may not enter, or no answer in time".

Since the audit's review of 2026-12-10 (C-1, C-2, C-4, C-5, C-7, C-11, C-12) the worker reads more narrowly
(`engine-confirm.ts`, `submissions.ts`): an arm names the engine's site only on a company's own page (C-2 (b): a `site:`
application key); only the tab's newest press is read (C-1, `engineWaiting`: a press supersedes every earlier one of the
tab, as the reference's one pending submission per tab did), within `CONFIRMATION_PAGE_MS`, or `SUBMIT_ARM_MS` after a
hand-over (`pageWindowOf`); never a document the tab showed at the press (its baseline: `documentsOf`, the frames listed
at `submit/armed`, their ids kept in memory alone), nor one that began more than `ENGINE_PRESS_SLACK_MS` before it
(`startedAt`, its `performance.timeOrigin`); a document whose reading found nothing is read once more (C-5,
`MAX_DOCUMENT_READS`, at the tab's next load or `ENGINE_REREAD_MS` later); at most `MAX_ENGINE_SUBFRAMES` subframes and
`MAX_CONFIRM_DOCUMENTS` documents of one press (C-7); and a rule taken tells the arming document (C-2, `engineTaken`:
`submit/taken`, so its run is done and never says to submit again), else marks the application's RunState stored for the
tab submitted. In the driver: (C-4) `driver/navigation.ts` records the document's history at the press (`historyOf`, the
Navigation API's entry ids, in `armSubmission`), and a success read by the address alone counts only on a page the press
led to (`routeCountsAfterPress`: never one the person went Back or Forward to; Mphasis's thank-you route, which names no
job, only on a page of the document made since the press); `driver/confirm.ts` never takes Mphasis's route in a new
document (a page loaded again or restored); (C-11) the site's errors end a reading only where they are new since the
document's first reading began (`errorsAtFirstRead`: an element not shown then, or its words changed), as the
reference's watch counted them (`baselineErrorTexts`), except on iCIMS, where any error shown ends it, as the
reference's resumed watch had it there; and (C-12) SuccessFactors' sent page is never taken in a new document
(`isRuleSite`): the reference took it only with its DOM receipt bound to the posting armed
(`readSuccessFactorsDomReceipt`, the company and job read from the arming page), which the worker's arm does not carry.
Tests: `src/background/engine-confirm.test.ts`; engine-nav.browser.test "reads on past an error shown as the read began,
and is ended by one shown, or reworded, after it (C-11)", "ends a read of the document again at an error that ended its
first, and on iCIMS at any error shown (C-11)", "never takes SuccessFactors' sent page in a new document, its message
and its button there (C-12)", and the C-4 tests of "Mphasis's thank-you route on RippleHire".

## Changing the engine

The engine is ordinary source now: change the module, run `npx tsc -p engine/tsconfig.json` and the tests. The rules
below keep it as easy to read as the conversion left it.

### Constants

A constant value is defined once, in `constants/`, and imported where it is used. The conversion moved 1756 of them
(1414 at the top of a module, 342 inside functions) into 1564 definitions:

- `constants/sites/<site>.ts` for one site's (`constants/sites/shared.ts` for the modules several sites share),
  `constants/fill/<folder>.ts`, `constants/<folder>.ts` for `core`, `api`, `background`, `store`, `utils`, `driver`,
  `entries`, `navigation` and `platform`, and `constants/http.ts` for the HTTP status and error codes
  (`utils/http-status.ts`). A value used by several areas lives in the most general of them.
- A constant value is a `const` computed from literals and other constants alone (a string, number, list, object, set,
  map, regular expression, or an expression of those, spreads included), whatever its name's case, or what a builtin
  computes from them without running any of the engine's code (a list joined, a string split or trimmed, `Object.keys`
  of an object, `RegExp(...)` of a pattern). At the top of a module, every one moved that no code changes. Inside a
  function, one moved where sharing it changes nothing the function does: a string, number or other primitive, a
  regular expression without the `g` or `y` flag (those keep where a search stopped), or data the function only reads
  and hands nowhere.
- Each file says which modules its values came from (and the function, for one from inside a function). A value that
  several modules defined alike is defined once, under one name: copies under the same name; copies under other names
  that the conversion's review found to be one thing (`constants/core.ts PHONE_COUNTRY_CODE_LABEL` stands for 13 copies
  under 9 names, `JOB_ID_PARAM` for `TI_ID_PARAM`, `JOB_ID_PARAM` and `JOB_ID_QUERY_KEY`); and, from inside a function,
  a list, object or regular expression, or a string of 20 characters or more, under any name. In all, 103 definitions
  stand for 295 constants. Values that only look alike (two settings that happen to share a number) stay separate. One
  set is shared although its copies list the same codes in different orders, because every use of it only asks `.has`
  or `.size` (`constants/sites/shared.ts CANADIAN_PROVINCE_CODES`).
- A module that exported a constant still exports it, from its constants module, so its importers did not change.
- Modules that held nothing but constants in the reference are kept whole: `general.ts`, `enums.ts`, `core-enums.ts`
  (one of its values is `enums.ts`'s, re-exported), `country.ts`, `phone-country-code.ts`, `storage.ts`,
  `tailorit-web.ts`, `option-resolve-rollout.ts`, `sites/successfactors-countries.ts`, `jobs/`, and the JSON of
  `site-rules/` and `inventory-match/`.
- What stays where it is: a value the code changes or fills (a cache, an empty list or map it adds to: 33); a name for
  another constant's value (`const A = B.c`: 21), which is already one source, and a value read through one
  (`fill/crawler/target.ts ORACLECLOUD_PATH_REGEX`, from `ORACLECLOUD_SITE.pathRegex`); inside a function, data the
  function hands on or changes (73), a constant read before its declaration runs (11, where reading it throws), and a
  value it computes from its own constants (UltiPro's `sectionSelector.replace("#", "")`). So does every constant of a
  function handed to the page as its own source (`chrome.scripting.executeScript({ func })` in `background/`): the page
  runs only that text, which can import nothing. And what is not data: a value the module's own functions compute (the
  XPath strings Jacobs', iCIMS's and JobDiva's rules build with `classContainsXPath(...)` and the like), one that holds
  functions (`core/pagenation.ts OBSERVER_LIST`), a symbol (`Symbol(...)`, `Symbol.for(...)`: a token, not a value), and
  `core/site-rules/builtin.ts BUILTIN_SITE_RULES`, the index of the site rules' JSON, which is itself in
  `constants/site-rules/`.

The values added since v4.0 ("Changes since v4.0") are defined by the same rules, each under the module it came from
(test/engine-fixes.test.ts "defines the constant values added since v4.0 in constants/"); a regular expression with the
`g` flag inside a function stays there (`sites/adp-workforcenow/operations.ts currencyCodesOf`).

### Types

`tsconfig.json` checks the engine leniently (`strict: false`): most of its values are untyped (`any`), as the
JavaScript was, and new code can be typed as tightly as it likes. Every type the conversion wrote is erased by esbuild
and changes no code:

- `declare` fields for what a class assigns to `this` (a `declare` field defines nothing at run time), and optional
  method signatures for the hooks a base class calls and each site's filler defines (`BaseFiller`'s
  `getFieldHandlers?(...args: any[]): any`);
- `?` on the parameters a call leaves out, and an overload where a call passes more arguments than a function lists;
- the element a DOM value is: at its query where it has one (`querySelector<HTMLInputElement>(...)`), else on its
  variable or its use; the element the selector's tag names, else the one the variable's name says (`backingSelect`,
  `submitButton`), else the first standard element type with every property the code reads;
- `Record<string, any>` for an object the code adds properties to, and `any` where nothing narrower is true.

`untyped.d.ts`: given an untyped `x`, TypeScript's own types make `Array.from(x)`, `Object.values(x)`,
`Object.entries(x)` and `new Set(x)` answer `unknown` values; these overloads answer `any`, as TypeScript already does
for `new Map()`. A typed argument keeps its own type. A `new Promise(...)` resolves to what its context says, else to
`any` (TypeScript would say `unknown`). Three settings keep the code as it was: `verbatimModuleSyntax` (every import
runs, in order), `useDefineForClassFields` (class fields as JavaScript defines them) and `alwaysStrict` (strict-mode code,
as the reference's bundles ran).

ESLint checks `src/` with the repository's rules, less those that would ask for a change of behaviour or of the
reference's own way of writing (`eslint.config.mjs` lists them and says why).

## How a fill runs

The extension's own run (`src/content/orchestrator.ts`) still drives every application: the panel's **Autofill**, the
auto-apply agent and the sequential queue all start it in the frame that shows the form, as before. Where a reference
filler owns that frame, the run hands it each step to fill and asks the reference which control moves the application
on, how to press it, and whether a Submit went through. Its own checks stay: Sign-in, CAPTCHA, the required fields left,
the person's Next and Submit modes, the agent's skips, and the TailorIT agent and queue contract.

1. The run begins (`run/begin`). In a real run the worker answers `engine: true` (every press, the agent's and the
   queue's included; never a dry run). In the e2e build only after a spec turns the engine on, see below.
2. The run attaches the engine (`engine/attach`) before it first reads the page. The bridge (`src/background/engine/
   bridge.ts`) injects `engine.js` into that frame, and the frame's driver says whether a reference filler owns it
   (`fills: true`: the reference's frame rule, and a site filler its address names; a frame whose address names no
   site filler, such as a Google sign-in or file-picker frame, never fills). From then on the run's adapter is read through `src/content/engine-nav.ts` (see "Next, Submit and the
   confirmation"). A frame no reference filler owns keeps the extension's own adapters, untouched.
   The bridge never injects a CAPTCHA or anti-bot vendor's frame, a LinkedIn frame, or a host that the reference's
   manifest excluded (`engineMayEnter`). The reference's frame rule matches a frame's whole address as text, so an
   hCaptcha frame or LinkedIn's apply widget whose address names the ATS page would otherwise match it.
3. Panel presses only: frames the engine owns that show no form to the content script (an ATS form the reference fills
   inside an iframe, found with the reference's own rule: `checkSupportDomain`, `checkSupportIframeSrc`,
   `shouldSkipAutofillIframeSrc`) are filled by the engine on its own (`service.ts fill`). For each, the worker begins a
   run exactly as `run/begin` does. Not at a page whose application frame shows only a way in, nor a top frame whose
   filler only hands the fill to such a frame (2026-12-10: GoHire's, JobScore's OFCCP). Under After page turn Auto, a
   fill such a frame's filler begins by itself on its next page within a while after the run ended is taken on as a
   run of its own the same way, under that run's application, job and AI rules (2026-12-10, "Changes since v4.0": the
   audit's S3-02 and its review); one the worker does not take on runs nothing.
4. Panel presses only, before 3: the worker asks the top frame's driver to `enter` (`ENGINE_ENTER_MS`). Where the
   page's site (`getTargetName`) is in `ENTRIES` (`entries/content.ts`) and no run is going on, the driver waits for
   that site's own control to be drawn (`ENTER_FIND_MS`; a Cancel meanwhile ends the wait, unpressed) and presses it
   once, if it is shown and enabled and the application is not drawn yet. It then waits for the application to be drawn
   and load, and the worker reads the tab's frames again for it (`ENGINE_ENTER_FRAMES_MS`). One `enter` runs at a time.
   The entries:
   - Comeet (2026-12-06): a posting on www.comeet.com draws its application iframe only once its "Apply for this job"
     (`button#showApplyForm`) is pressed, and the reference's Comeet filler fills only that frame. A second press closes
     the application, so the control is never pressed while it shows.
   - GoHire (2026-12-07): a posting on jobs.gohire.io draws its application in an app.gohire.io/widget/ iframe only once
     its "Apply Now" is pressed (the reference's own XPath, `xpath`).
   - RippleHire (2026-12-07): the reference's filler presses a posting's Apply (`button#btn-apply`) only while it reads
     "Apply now"; a tenant's own words differ (Mphasis's "APPLY"), so the entry presses it by its id. The posting draws
     it about 9 s after its page loads, hence the wait for the control.

## Steps of a run

Each step of a run whose frame the engine owns is filled by the reference's filler, not by the run's own loop:

1. The run asks for the step (`engine/fill`). The worker starts the frame's driver under the run's own id, with the run's
   posting, resume and profile in the shape the reference read (`structured.ts`). Each education and employment entry
   carries its period as the reference's backend named it, `Start` and `End` (YYYY-MM) and `isCurrent` (a current role
   has no `End`), which UltiPro's, Workday's and iCIMS's fillers read for the dates (2026-12-08). 2026-12-10 (wave 2):
   first the run waits until the adapter says the step a person sees is drawn (`Adapter.stepReady`, Workday's: one step
   page under a bar whose active step is not the account's, no loading panel or skeleton, its questions drawn), the step's
   signature read twice across a settle, at most `STEP_READY_CAP_MS` (20 s, longer while the tab is hidden), as the
   reference waited for Workday's page before its filler started; a step that turned meanwhile is the step filled. The
   same wait comes at the first scan of a run that goes on (Continue, a pause gone, a sign-in, a reload). The ask names the
   step; a frame whose filler still ends the same run's fill of the step before answers `busy` (that fill told to stop),
   and the run asks again, `ENGINE_BUSY_TRIES` times at most, then fills the step itself.
2. The filler talks to the worker over a port named `tia-engine` (`wire.ts`). Each `sendToBackground` call becomes a
   `req` message, and `handlers.ts` answers it:
   - `getGptResults`: the form's rules become the planner's field specs, and the extension's own planner answers them
     from the profile, saved answers and TailorIT's AI (`answerer.ts`). The answers go back as the option texts the
     rules named, in the formats their descriptions ask for (`format.ts`: "+1 United States", the national number,
     YYYY-MM, digits only). A rule is planned under its own label, but for the disability form's boxes under its
     legend "Please check one of the boxes below:" (Workday's Self Identify step), planned under the form's title
     "Voluntary Self-Identification of Disability", which the planner reads as the disability question; the answer
     still goes back under the legend (2026-12-08). A checkbox rule whose two options are a Yes and a No (Ashby's Yes/No
     buttons), or whose boxes are radio buttons (`inputType: "radio"`, UltiPro's radio groups), is planned as one
     choice, which TailorIT's AI may answer, and goes back as the chosen option's text in a list (2026-12-08).
   - `getAutofillInfo`, `getUserProfile`: the profile in the reference's shape.
   - resume and cover-letter files: from TailorIT through the worker's authenticated client.
   - `resolveAutofillOperation`, `resolveAutofillClientSearchStep`: the site's own search, run by the worker, with a fuzzy
     match on the person's answer (`search.ts`, `match.ts`); a list still loading is read again first
     (`CLIENT_SEARCH_PENDING`, as the reference's backend answered). No AI and no TailorIT call is involved. Two are made
     in the frame that asked (`page-search.ts`, 2026-12-07): Google's Places predictions (Rippling's Location), through
     the page's own `AutocompleteService`; and a search on the page's own origin whose worker request failed
     (SmartRecruiters' City), same-origin with the page's cookies.
   - the reference's browser-only handlers (main-world React/Workday/Ashby helpers, Oracle and iCIMS readers, the
     Greenhouse custom board's job metadata; since 2026-12-10 Meta Careers' location, whose city search the asking
     frame makes again: "Changes since v4.0"): run unchanged from `dist/background.js`, with the sender Chrome gave them
     (the frame's tab with its window and top address, frame, document and address, and this extension's id, which
     some of them check). Chrome runs a
     main-world function's own source in the page, so `dist/background.js` is built without esbuild's `keepNames`
     (2026-12-07): its `__name(...)` calls are undefined in the page, and each such helper threw before it ran.
   - telemetry, credits and attribution: answered as a success that changes nothing.
3. While it fills, the driver's progress snapshots (labels and statuses only, never values) are the frame's progress:
   the reference's tracker (`fieldRequiredStatus`, `filledFields`, `missingFields`, `currentField`, and its
   education and employment `sectionResults`, each row's fields with their status and whether each is required).
   **Skip** reaches the filler.
4. The run reads how the step stands (`engine/poll`) until the filler ends, the person presses **Stop**, or
   `ENGINE_STEP_MAX_MS` passes. Each read carries that progress, and the run shows it live. The end carries the labels
   of the answers that were the AI's guesses, and whether one is a legal question (for the Submit mode and the agent's
   skip). 2026-12-10 (wave 2): `ENGINE_STEP_MAX_MS` counts from the filler's last change in progress (a hidden tab's
   slowed timers stretch a fill that still moves), `ENGINE_STEP_CEILING_MS` (30 min) in all. A filler that ended its own
   fill (`moved`: Workday's step check once its bar shows another step) is no Stop: the page settles, and a step it
   turned to is scanned and filled as the step it is. A stop asked of the filler ends the run at once: the person's Stop
   the run heard, and one the run never asked for, the person's Cancel the worker told the filler before the frame heard
   it (`src/background/panel.ts`), or the auto-apply agent letting go of the tab.
5. The run then judges the step as the page shows it (`src/content/engine-step.ts`): each field a person can answer is a
   row, filled where the page shows an answer, else flagged when required. A stopped step reports what the filler had
   written by then. Validation, the required fields left, Next and Submit read the page again, as for any step.
   2026-12-10 (the owner's D9: "Whatever the engine leaves empty on a step is filled by TailorIT's own fill afterwards:
   only fields still empty, never overwriting"): before it is judged, TailorIT's own fill (`src/content/loop.ts`, the
   planner, the extension's widgets) writes the fields the filler left empty: a field it first sees empty, that the
   person never touched, outside the form's account section (Sign-in alone types that), its required fields first; the
   profile, saved answers and TailorIT's AI as the modes say, agreements and signatures as the Consents mode allows.
   Nothing the filler, the page or the person set is written over, and fields its own writes reveal are filled the same
   way (`orchestrator.ts engineGapFill`, `gapScope`). Never in a dry run, after the person's Stop, or once a Submit of
   the application was pressed in the document. Its rows stand beside the filler's in the step's rows.
6. What the panels list is the reference's own list (`src/shared/engine-rows.ts`), as its panel listed it: each field
   of `fieldRequiredStatus` in its order, under the filler's label, Required or Optional as the filler says, and each
   education and employment row as an Education or Work Experience entry whose fields are categorized by their labels
   (school, degree, discipline; title, company, dates). Each listed label is linked to the scanned field it names, so the
   row keeps that field's key (the panel's focus) and shows a field the person filled since as filled.
7. The filler runs once per step, as the reference ran it once per press (2026-12-07, the owner: "autofill is applied
   twice or more on some platforms (especially, ultipro, sometimes workday, sometimes smartrecruiter)"):
   - The step is the one the filler left. Some fillers move the page through the adapter's own states. UltiPro's
     uploads the resume, which draws UltiPro's resume review, and saves that review back into the application. Apple's
     chooses to apply by hand and presses its own Continue. The run validates the page the filler left (`FILLED`'s
     `signature`, `src/core/steps/machine.ts`). It no longer reads that page as a step changed under it and fills it
     again. 2026-12-10 (wave 2): only where the adapter says its filler moves the page itself (`quirks.engineMovesSteps`:
     UltiPro), or tells no steps apart itself (Apple's, read through the reference's page watch). On any other adapter
     with its own steps (Workday, SmartRecruiters), another step the page shows once the filler ended (a late Save and
     Continue, the person's Next) is filled as that step; the step filled is remembered under its own signature.
   - No fix pass runs the filler over the whole step again. An engine step's errors are the person's, but (2026-12-10,
     D9) those on a field the page shows empty, that the person never touched, are TailorIT's own fill's to fix: the
     validation's fix pass runs it again (never the filler), and Next follows as for any step.
   - 2026-12-10 (the owner's D10: "if a step is unchanged about 45 s after the extension pressed Next and shows no error,
     press Next once more"): an engine step waits `ENGINE_TRANSITION_CAP_MS` (45 s, longer while hidden) for the next
     after the run's Next, and one still shown then with no error gets Next once more (`RunState.stepPresses`,
     `MAX_STEP_PRESSES` 2). A rest after an auto-advance refusal (the page still busy, Next not drawn, a value committed
     late) is read again at the page's quiet moments and after growing waits (`RECHECK_WAITS_MS`: 2, 6, 14, 30 and 62 s
     after the rest began), the step's rows counted as they read now, `RECHECK_MAX` (5) times within `RECHECK_WINDOW_MS`
     (90 s; 270 s while the document is hidden, `capFor`, its timers the worker's there), and Next is pressed once it may
     be (`RECHECK`), as it is on the person's committed answer at rest (never while they type, never behind their own
     Next); the auto-apply agent waits meanwhile (`FrameReport.rechecking`). Once the re-reads are over, a rest under
     Next Auto says why Next was left to the person: the report's notice `next-held` and the page's toast, by its reason.
   - The reference's page watch never adds a step beside the adapter's own signature (next section).
8. A frame keeps one filler for the application it fills, as the reference kept one for the page
   (`driver/keeper.ts`, 2026-12-08, the owner: "In UltiPro, when it is entered to 2nd step(after 1st step), autofill
   is re-applied for all ... 1st step and 2nd step is on 1 page"). The worker names the run's application in `start`
   (`applicationKey`); a new filler is made only for another application, never because the address changed under the
   same one (UltiPro's `#`), so the filler's own memory of what it filled (UltiPro's repeat fill) holds for the page.
9. What the filler did in a document is the document's (`RunEnv.engineSteps`, `src/content/orchestrator.ts`
   `engineAgain`; 2026-12-08, the owner: "In applytojob ... it is re-filled after I verify reCAPTCHA", "Oraclecloud is
   same. when I submit, it is refilled again"). A run that goes on by itself (its pause gone, Continue, its next step)
   never runs the filler again over a step it filled in this document: the step is judged as it stands. Once a Submit of
   the application was pressed in the document, nothing the page draws after it is filled by itself. A fresh press of
   Autofill fills its first step again, as each press of the reference's ran its filler. 2026-12-10 (wave 2): a step
   whose filler did not finish (stopped at its cap, or ended itself: `moved`) is judged but never remembered as filled,
   so a run that goes on fills it again.

The side panel offers **Autofill** on a tab no frame of the extension is on yet where the reference supported the
address alone (`engineSupportsAddress` in `entries/background.ts`: its site registry's domains, patterns and constrained
routes, never a confirmation page or a domain it fills only inside another page's frame), so a filler that presses the
site's own Apply (Zoho Recruit's "I'm interested") runs as the reference's did. 2026-12-10 (the audit's S6-03): and,
while the company career sites act, on a company's own https page whose top document names an iframe the reference
filled inside another page (`engineSupportsFrameAddress`: its frame rule, `core/utils.ts checkSupportIframeSrc` and not
`shouldSkipAutofillIframeSrc`; a Comeet, Zoho Recruit, JobScore, BrassRing, GoHire or Intuit quiz form), one the engine
may enter (`src/background/engine/bridge.ts engineMayEnter`: no CAPTCHA vendor's, LinkedIn's or employee HR system's),
as the reference's top frame offered it (its `checkSupportStatus` read its iframes' addresses). The addresses are read
as the reference read them, by one function in the page's top frame alone (`src/platform/chrome.ts frameSources`):
nothing runs in the iframes until the person's Autofill, which the engine fills as before (`bridge.ts claim`). Tests:
`src/background/reports.test.ts` "on a company's page that frames a form the engine fills (S6-03)"; engine-bundle
"reads the reference's frame rule off an iframe's address".

## Next, Submit and the confirmation

Where the engine owns the frame, the run's adapter answers from the reference's rules first
(`engine/src/driver/navigation.ts`, read by `src/content/engine-nav.ts`). Where the reference names nothing, the
adapter's own hooks answer as before.

| The run asks | The reference answers with |
| --- | --- |
| the step's Next, Submit, and whether the step is the last | its helper button's target (`NextPageButton getNavigationTarget`: `continue` on a step that is not the last, `submit` on the last), else the site's submission rule's button (`ATS_SUBMISSION_RULES[site].button`) |
| how to press it | its per-site click (`clickNavigationTarget`, the iCIMS continue request with its page-change checks), only after the press's own door allowed it (`src/dom/fillers/not-submit.ts`: the step machine's Next, the Submit exception) |
| whether the page changed to a new step | its own page watch (`core/pagenation.ts OBSERVER_LIST`), heard by the wait for the next step (a reason to look again). Its page changes are the step's signature only where the adapter has no signature of its own (2026-12-07: counted beside the adapter's signature, one Next was two steps, because the two see it at different moments: Workday's watch waits for the new step's body, and SmartRecruiters' polls every 800 ms and counts a page whose errors showed after Next) |
| whether a Submit went through | its success rules (`findCompletionMatches`, new since the press) as success signs, and its address-only rules as the page after submitting; in a new document the tab loads after the Submit (2026-12-10, S2-01), the same rules against the armed address, read by the driver's `confirm` the worker asks there (`driver/confirm.ts`) |
| what went wrong after a Submit | its submission errors, added to the step's errors |

Nothing here decides whether to press: Submit mode, Next mode, CAPTCHA and the required fields left stay the run's.

All backend traffic goes to the extension's configured TailorIT origin. Nothing calls the reference's API hosts.

## Stand-ins

| Stand-in | Replaces | Why |
| --- | --- | --- |
| `platform/runtime.ts` | `chrome.runtime.sendMessage` in the page | Requests go over the `tia-engine` port, which the worker accepts only from documents it injected. The port reconnects after a worker restart, and reads `runtime.lastError` when the browser closes it (a page moved into the back/forward cache), so Chrome reports nothing unchecked. Once the extension is reloaded, updated or removed (`alive()` false), a message is dropped, never an uncaught "Extension context invalidated." from a timer, and a fill still running in the page stops (2026-12-07). A request then never settles, nor does one whose port closed because the extension went (a stopped worker's still fail): the reference awaits most of its asks without a catch, and each was an "Uncaught (in promise)" on the extension's Errors page (2026-12-08). |
| `platform/messaging.ts` | `@plasmohq/messaging` | `sendToBackground` posts on that port. |
| `platform/storage.ts` | `@plasmohq/storage` | The extension refuses content scripts any `chrome.storage` access, so in a page the engine keeps its state in memory for the page's lifetime. The worker side uses `chrome.storage` under a `tia-engine:` prefix. |
| `platform/chrome-content.ts` | every `chrome` in the page bundle | 2026-12-08 (the owner, from Chrome's Errors page: "Uncaught Error: Extension context invalidated.", engine.js, on Rippling and Greenhouse): what the reference leaves in a page (its Submit tracking, field progress, storage watchers, version reads) calls Chrome's APIs after the extension is reloaded, updated or removed, and each call throws. Through this `chrome`, once `runtime.id` is gone, a call does nothing and answers `undefined`, a property read that throws answers `undefined`, and a promise an API answered never settles if it fails because the extension went. While the extension is there every call, answer and error is Chrome's own. Only code that names `chrome` goes through it (`globalThis.chrome` does not, and the entries' and `runtime.ts`'s checks read that). |
| `platform/chrome-background.ts` | `chrome.webNavigation` (background only) | The manifest holds no `webNavigation` permission, so frames are read with `chrome.scripting.executeScript`. Each frame's parent is read from its ancestors' origins (`location.ancestorOrigins`), frame 0 where that names no single frame (2026-12-10, "Changes since v4.0"); its `onCommitted` never fires. |
| `fill/session.ts` | `contents/index.js` | The reference's in-page app entry; the driver in `entries/content.ts` replaces it. |
| `platform/react-stub.ts`, `platform/ahooks-stub.ts`, `platform/textarea-generate-button.ts` | the reference's React UI | The engine draws no UI; the extension's panel does. |
| `api/env-resolver.ts` | `api/env-resolver.js` | The reference's backend address becomes a reserved name that never resolves (`engine.invalid`), so a direct call fails at once. |
| `platform/console.js` | Node's `console` module | The bundle's own `console` (below). It stays CommonJS, as the reference's build loaded it; `console.d.ts` types it. |
| `driver/validity.ts` | the validity reads of an input, in the engine's world | 2026-12-08 (the owner, from Chrome's Errors page: "Pattern attribute value ... is not a valid regular expression", engine.js `fillInputTextField` on Lever): a page's `pattern` Chrome cannot compile under its `v` flag (Lever's email) is ignored by Chrome, which says so once, naming the script that first read the box's validity with a value in it: the fillers, which read it right after writing. `checkValidity`, `reportValidity`, `validity` and `validationMessage` hide such a pattern for the moment of the read and put it back, so the answer is Chrome's and Chrome compiles nothing for the engine. Installed by the driver in the frame's isolated world; the page's own scripts never see it. Not covered: `input:invalid` selectors (iCIMS's validation relay) and a page that styles `:invalid`, where Chrome compiles the pattern as the value is written. |
| `platform/quiet-console.ts` | every `console` in a production build | The fillers' ~660 warnings and errors would show on Chrome's Errors page for the extension, and name a page's labels (and at times the values filled) on its console. A production build writes nothing; `--dev` keeps the real console. |

## Deliberately left out

- The reference's final-submit helpers (`submitIcimsPacketLeaf`, the iCIMS sidebar submit through its background). The
  extension submits only through its own gates, pressing the target the reference names.
- The reference's targets that sign in or create an account. The extension's own Sign-in handles those pages.
- The reference's network receipts where no page-world watcher of the extension's runs: HRMDirect's, Mphasis's on
  RippleHire (its thank-you route is read instead), and Oracle's on an employer's own domain before the content script
  found its form. A confirmation that loads in a new document is no longer left out (2026-12-10, the audit's S2-01 =
  S5-02): this list said the extension's own address rules (`confirmationAfter`) still judge it, which holds only for
  the platforms the extension reads by address, never for a company's career page or Taleo Business Edition; the worker
  now asks the engine's rules in that document ("Changes since v4.0", "The confirmation of a Submit").
- Its click telemetry and job-tracking messages (`markAtsJobApplied`). The run reports the result to TailorIT itself.
- Its streamed answers (`getGptResultsStream`). `getAutofillConfig` answers `autofillStreamEnabled: false`, and since
  2026-12-10 the engine never streams whatever it reads (`fill/methods/answer.ts requestAutofillResults`), so every
  fill uses `getGptResults`.
- Its credits, payments and A/B calls. TailorIT has none of these, so they answer null or an empty
  success.
- Its remote site rules (the selector rules its backend could send, `/dd/autofill/site-rules`, merged key by key over
  the built-in ones for ADP Recruiting, ADP Workforce Now, Ashby, Greenhouse, Lever and Workday; `getSiteRules`,
  `refreshSiteRules` and their 15-minute refresh), their kill switch (`siteRulesKillSwitch`) and their A/B arm
  (`autofill_site_rules`), 2026-12-10, the audit's S6-06. The extension takes no remote selector rules
  (docs/SPEC-AMENDMENTS.md "What still binds"; its "Not adopted": remote site rules and kill switch, A/B tests). The
  engine reads the built-in rules alone, the same JSON with the same per-key fallback (`core/site-rules/builtin.ts`,
  `constants/site-rules/`), as the reference did on its off arm: its gate reads `chrome.storage.local` in the page,
  which the extension closes to pages, so it reads off (`fill/shared/site-rules-enabled.ts`) and no rule is asked for.
  Should one be asked, `getSiteRules` answers null (`src/background/engine/handlers.ts`), as a backend with none, and
  is not logged as unanswered.
- An SSN written in the profile's free-text note, 2026-12-10, the audit's S7-03. The reference's ADP Tax Credits (WOTC)
  and JobCredits fillers, and iCIMS's SSN groups, filled an SSN box (and its Confirm SSN) from an explicit "SSN: ..."
  line in its Autofill Information's "Anything else" (`additionalApplicationInfo`, which came with `getAutofillInfo`:
  `fill/shared/explicit-ssn.ts readExplicitSsn`, kept as it was). The autofill information the worker builds carries no
  such note (`src/background/engine/structured.ts autofillInfoOf`), so those fillers find none, and the planner hands an
  SSN box to the person: a national ID is never filled nor sent to the AI (docs/PRIVACY.md; docs/SPEC-AMENDMENTS.md,
  "The forms on every platform"). An unattended run stops there for the person.
