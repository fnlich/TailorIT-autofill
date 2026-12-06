# The autofill engine

The extension fills applications the way its reference build did. That build is TailorIT's earlier autofill extension,
a Plasmo/Parcel app whose sources were kept as `TailorIT-autofill-refer-source`. This folder holds that build's site
fillers, the shims that let them run inside this extension, and the script that bundles both.

Where a reference filler supports a page, it fills each step of the application, and the reference's own rules find and
press its Next and Submit and read whether the Submit went through. The extension's run keeps its checks around them.
The extension's own adapters (`src/adapters`) fill only the frames that no reference filler claims.

```
engine/
  ref/        the reference's modules, vendored as Parcel's CommonJS output (only the files the bundles read)
  shims/      stand-ins for what the reference relied on but this extension does not ship (see below)
  entries/    content.js: the driver injected into a frame; navigation.js: the reference's Next, Submit and
              confirmation rules, which the driver offers the run; background.js: the reference's browser-only handlers
  build.mjs   esbuild: ref + shims + entries -> dist/content.js and dist/background.js
  dist/       build output (git-ignored); wxt.config.ts publishes dist/content.js as engine.js
```

## Building

`wxt build` and `wxt` (dev) build the engine first through the `ready` hook in `wxt.config.ts`. To build it on its own:

```
npm run engine:build          # minified
node engine/build.mjs --dev   # unminified, inline source maps
node engine/build.mjs --vendor <reference>/src   # re-vendor engine/ref from the reference's sources
```

The build fails if a vendored module imports a file that `engine/ref` does not hold. `scripts/check-build.mjs` checks
that every build ships `engine.js` within its budget and that the bundle names none of the reference's backend hosts.
`test/engine-bundle.test.ts` builds the engine into a temporary folder and checks that every reference background
handler can be called.

In the e2e build only, a run uses the engine only after a spec sets `e2e:engine` to `true` in `storage.session`, as
`e2e/specs/96-engine.spec.ts` (the panel) and `e2e/specs/98-engine-auto.spec.ts` (the agent and the queue) do. This lets the older specs keep testing the extension's own adapters, which still
fill every frame no reference filler claims. `check-build.mjs` fails any production bundle that contains the key.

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
   (`fills: true`). From then on the run's adapter is read through `src/content/engine-nav.ts` (see "Next, Submit and the
   confirmation"). A frame no reference filler owns keeps the extension's own adapters, untouched.
   The bridge never injects a CAPTCHA or anti-bot vendor's frame, a LinkedIn frame, or a host that the reference's
   manifest excluded (`engineMayEnter`). The reference's frame rule matches a frame's whole address as text, so an
   hCaptcha frame or LinkedIn's apply widget whose address names the ATS page would otherwise match it.
3. Panel presses only: frames the engine owns that show no form to the content script (an ATS form the reference fills
   inside an iframe, found with the reference's own rule: `checkSupportDomain`, `checkSupportIframeSrc`,
   `shouldSkipAutofillIframeSrc`) are filled by the engine on its own (`service.ts fill`). For each, the worker begins a
   run exactly as `run/begin` does. Not at a page whose application frame shows only a way in.

## Steps of a run

Each step of a run whose frame the engine owns is filled by the reference's filler, not by the run's own loop:

1. The run asks for the step (`engine/fill`). The worker starts the frame's driver under the run's own id, with the run's
   posting, resume and profile in the shape the reference read (`structured.ts`).
2. The filler talks to the worker over a port named `tia-engine` (`wire.ts`). Each `sendToBackground` call becomes a
   `req` message, and `handlers.ts` answers it:
   - `getGptResults`: the form's rules become the planner's field specs, and the extension's own planner answers them
     from the profile, saved answers and TailorIT's AI (`answerer.ts`). The answers go back as the option texts the
     rules named, in the formats their descriptions ask for (`format.ts`: "+1 United States", the national number,
     YYYY-MM, digits only).
   - `getAutofillInfo`, `getUserProfile`: the profile in the reference's shape.
   - resume and cover-letter files: from TailorIT through the worker's authenticated client.
   - `resolveAutofillOperation`, `resolveAutofillClientSearchStep`: the site's own search, run by the worker, with a fuzzy
     match on the person's answer (`search.ts`, `match.ts`). No AI and no TailorIT call is involved.
   - the reference's browser-only handlers (main-world React/Workday/Ashby helpers, Oracle and iCIMS readers): run
     unchanged from `dist/background.js`.
   - telemetry, credits and attribution: answered as a success that changes nothing.
3. While it fills, the driver's progress snapshots (labels and statuses only, never values) are the frame's live report
   (`report.ts`), so the side panel and the page's panel show the reference's fills in the extension's own UI. **Skip**
   reaches the filler.
4. The run reads how the step stands (`engine/poll`) until the filler ends, the person presses **Stop**, or
   `ENGINE_STEP_MAX_MS` passes. The end carries the labels of the answers that were the AI's guesses, and whether one is
   a legal question (for the Submit mode and the agent's skip).
5. The run then judges the step as the page shows it (`src/content/engine-step.ts`): each field a person can answer is a
   row, filled where the page shows an answer, else flagged when required. A stopped step reports what the filler had
   written by then. Validation, the required fields left, Next and Submit read the page again, as for any step.

## Next, Submit and the confirmation

Where the engine owns the frame, the run's adapter answers from the reference's rules first
(`engine/entries/navigation.js`, read by `src/content/engine-nav.ts`). Where the reference names nothing, the
adapter's own hooks answer as before.

| The run asks | The reference answers with |
| --- | --- |
| the step's Next, Submit, and whether the step is the last | its helper button's target (`NextPageButton getNavigationTarget`: `continue` on a step that is not the last, `submit` on the last), else the site's submission rule's button (`ATS_SUBMISSION_RULES[site].button`) |
| how to press it | its per-site click (`clickNavigationTarget`, the iCIMS continue request with its page-change checks), only after the press's own door allowed it (`src/dom/fillers/not-submit.ts`: the step machine's Next, the Submit exception) |
| whether the page changed to a new step | its own page watch (`core/pagenation.js OBSERVER_LIST`), heard by the wait for the next step and counted in the step's signature where the adapter's own signature did not change with it |
| whether a Submit went through | its success rules (`findCompletionMatches`, new since the press) as success signs, and its address-only rules as the page after submitting |
| what went wrong after a Submit | its submission errors, added to the step's errors |

Nothing here decides whether to press: Submit mode, Next mode, CAPTCHA and the required fields left stay the run's.

All backend traffic goes to the extension's configured TailorIT origin. Nothing calls the reference's API hosts.

## Shims

| Shim | Replaces | Why |
| --- | --- | --- |
| `runtime.js` | `chrome.runtime.sendMessage` in the page | Requests go over the `tia-engine` port, which the worker accepts only from documents it injected. The port reconnects after a worker restart. |
| `plasmo-messaging.js` | `@plasmohq/messaging` | `sendToBackground` posts on that port. |
| `plasmo-storage.js` | `@plasmohq/storage` | The extension refuses content scripts any `chrome.storage` access, so in a page the engine keeps its state in memory for the page's lifetime. The worker side uses `chrome.storage` under a `tia-engine:` prefix. |
| `chrome-background.js` | `chrome.webNavigation` (background only) | The manifest holds no `webNavigation` permission, so frames are read with `chrome.scripting.executeScript`. |
| `contents-index.js` | `contents/index.js` | The reference's in-page app entry; the driver in `entries/content.js` replaces it. |
| `react-stub.js`, `ahooks-stub.js`, `textarea-generate-button.js` | the reference's React UI | The engine draws no UI; the extension's panel does. |
| `env-resolver.js` | `api/env-resolver.js` | The reference's backend address becomes a reserved name that never resolves (`engine.invalid`), so a direct call fails at once. |
| `parcel-helpers.js`, `console.js` | Parcel's interop helpers, Node's `console` module | Same behaviour as the originals. |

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
