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
   run exactly as `run/begin` does. Not at a page whose application frame shows only a way in.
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
   has no `End`), which UltiPro's, Workday's and iCIMS's fillers read for the dates (2026-12-08).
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
     Greenhouse custom board's job metadata): run unchanged from `dist/background.js`, with the sender Chrome gave them
     (the frame's tab, frame, document and address, and this extension's id, which some of them check). Chrome runs a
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
   skip).
5. The run then judges the step as the page shows it (`src/content/engine-step.ts`): each field a person can answer is a
   row, filled where the page shows an answer, else flagged when required. A stopped step reports what the filler had
   written by then. Validation, the required fields left, Next and Submit read the page again, as for any step.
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
     again.
   - An engine step's errors are the person's. No fix pass runs the filler over the whole step again.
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
   Autofill fills its first step again, as each press of the reference's ran its filler.

The side panel offers **Autofill** on a tab no frame of the extension is on yet where the reference supported the
address alone (`engineSupportsAddress` in `entries/background.ts`: its site registry's domains, patterns and constrained
routes, never a confirmation page or a domain it fills only inside another page's frame), so a filler that presses the
site's own Apply (Zoho Recruit's "I'm interested") runs as the reference's did.

## Next, Submit and the confirmation

Where the engine owns the frame, the run's adapter answers from the reference's rules first
(`engine/src/driver/navigation.ts`, read by `src/content/engine-nav.ts`). Where the reference names nothing, the
adapter's own hooks answer as before.

| The run asks | The reference answers with |
| --- | --- |
| the step's Next, Submit, and whether the step is the last | its helper button's target (`NextPageButton getNavigationTarget`: `continue` on a step that is not the last, `submit` on the last), else the site's submission rule's button (`ATS_SUBMISSION_RULES[site].button`) |
| how to press it | its per-site click (`clickNavigationTarget`, the iCIMS continue request with its page-change checks), only after the press's own door allowed it (`src/dom/fillers/not-submit.ts`: the step machine's Next, the Submit exception) |
| whether the page changed to a new step | its own page watch (`core/pagenation.ts OBSERVER_LIST`), heard by the wait for the next step (a reason to look again). Its page changes are the step's signature only where the adapter has no signature of its own (2026-12-07: counted beside the adapter's signature, one Next was two steps, because the two see it at different moments: Workday's watch waits for the new step's body, and SmartRecruiters' polls every 800 ms and counts a page whose errors showed after Next) |
| whether a Submit went through | its success rules (`findCompletionMatches`, new since the press) as success signs, and its address-only rules as the page after submitting |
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
| `platform/chrome-background.ts` | `chrome.webNavigation` (background only) | The manifest holds no `webNavigation` permission, so frames are read with `chrome.scripting.executeScript`. |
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
- A confirmation that loads in a new document. The reference's in-page watch cannot see it; the extension's own address
  rules (`confirmationAfter`) still judge it.
- Its click telemetry and job-tracking messages (`markAtsJobApplied`). The run reports the result to TailorIT itself.
- Its streamed answers (`getGptResultsStream`). `getAutofillConfig` answers `autofillStreamEnabled: false`, so every
  fill uses `getGptResults`.
- Its credits, payments and A/B calls. TailorIT has none of these, so they answer null or an empty
  success.
