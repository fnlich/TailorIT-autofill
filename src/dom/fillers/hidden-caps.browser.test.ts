/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): the fillers' waits in a hidden document (a background tab, a
 * window minimized or covered), where the page's own timers wake once a second, are longer (thresholds.ts capFor):
 * - a date drawn in parts (date-parts.ts answered): the page's answer to the write, WIDGET_CAP_MS while shown;
 * - an upload's reveal (upload.ts revealUpload): the input the link shows, UPLOAD_REVEAL_CAP_MS while shown;
 * - an upload's confirmation (upload.ts awaitUpload): the page's word on it, UPLOAD_CONFIRM_CAP_MS while shown;
 * a cap the caller gives (timing.capMs) still first. The document is hidden as D2's tests hide one
 * (widgets/widgets-hidden.browser.test.ts): its visibilityState says so; this test page's own timers run on.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { configuredAdapter } from '../../adapters/configured';
import type { AtsConfig, UploadRule } from '../../adapters/configured/types';
import { JAZZHR_CONFIG } from '../../adapters/jazzhr/config';
import type { Adapter } from '../../adapters/types';
import { loadFixture, removeFixtures, type Fixture } from '../fixture.testkit';
import { scan } from '../scan';
import { capFor, UPLOAD_CONFIRM_CAP_MS, UPLOAD_REVEAL_CAP_MS, WIDGET_CAP_MS } from '../thresholds';
import { fillDateParts } from './date-parts';
import { awaitUpload, revealUpload } from './upload';

const undo: Array<() => void> = [];

afterEach(() => {
  for (const each of undo.splice(0).reverse()) each();
  removeFixtures(document);
});

/** The page answers this long after it is asked: past each shown cap of 2 s, within its hidden one. */
const ANSWER_MS = WIDGET_CAP_MS + 600;

const hide = (fixture: Fixture) => Object.defineProperty(fixture.doc, 'visibilityState', { configurable: true,
  get: () => 'hidden' });

/** The waits of this test page's timers started from now on (each setTimeout's time), as the caps are started. */
function timersStarted(): number[] {
  const started: number[] = [];
  const own = globalThis.setTimeout;
  globalThis.setTimeout = ((run: TimerHandler, wait?: number, ...rest: unknown[]) => {
    started.push(wait ?? 0);
    return own(run, wait, ...rest);
  }) as typeof setTimeout;
  undo.push(() => {
    globalThis.setTimeout = own;
  });
  return started;
}

/** A date drawn in parts, as Workday draws one (s2 wd; jr6-doors.browser.test.ts's, smaller): each part an input behind
 *  the digits it shows. Once a part is written, the page is busy (its form changes every 40 ms) for ANSWER_MS, then
 *  shows what each part holds. */
const DATE = `<!doctype html><html><head><style>
  .part { position: relative; display: inline-block; width: 40px; }
  .part input { position: absolute; left: 0; top: 0; width: 1px; height: 1px; transform: scale(0.01); }
</style></head><body><form id="f">
  <div id="field-from"><label id="from-label">From</label>
    <div id="from" role="group" aria-labelledby="from-label">
      <div class="part"><div id="month-display" aria-hidden="true">MM</div>
        <input id="month" role="spinbutton" aria-label="Month" value=""></div>/
      <div class="part"><div id="year-display" aria-hidden="true">YYYY</div>
        <input id="year" role="spinbutton" aria-label="Year" value=""></div>
    </div>
  </div>
  <p id="busy">0</p>
</form>
<script>
  let asked = false;
  for (const id of ['month', 'year']) {
    document.getElementById(id).addEventListener('input', (event) => {
      if (asked || event.target.value === '') return;
      asked = true;
      const busy = document.getElementById('busy');
      const ticks = setInterval(() => { busy.textContent = String(Number(busy.textContent) + 1); }, 40);
      setTimeout(() => {
        clearInterval(ticks);
        for (const part of ['month', 'year']) {
          const input = document.getElementById(part);
          if (input.value === '') continue;
          document.getElementById(part + '-display').textContent = input.value;
          input.setAttribute('aria-valuenow', String(Number(input.value)));
        }
      }, ${ANSWER_MS});
    });
  }
</script></body></html>`;

/** The date as Workday's adapter declares it (Adapter.dateFor), no digits typed. */
const dateAdapter = {
  dateFor: (control: Element) => {
    if (control.id !== 'from') return null;
    const doc = control.ownerDocument;
    const part = (name: 'month' | 'year') => ({ part: name, input: doc.getElementById(name) as HTMLInputElement,
      display: doc.getElementById(`${name}-display`) });
    return { parts: [part('month'), part('year')], alert: () => null, snapshot: 'synthetic Workday date' };
  },
} as unknown as Adapter;

async function datePage(hidden: boolean) {
  const fixture = await loadFixture(document, DATE, { width: 800, height: 400 });
  if (hidden) hide(fixture);
  const root = fixture.doc.getElementById('f')!;
  const scanned = scan(root, dateAdapter, { platform: 'workday' });
  const target = scanned.target(scanned.fields.find((field) => field.label === 'From')!.key)!;
  return { root, target };
}

describe('a date drawn in parts, in a hidden document', () => {
  it("hears the page's answer past the shown cap: the date verified", async () => {
    const page = await datePage(true);
    expect(await fillDateParts(page.target, '2025-04', { adapter: dateAdapter, root: page.root }))
      .toEqual({ wrote: true, verification: 'verified', reason: 'ok', needsUserAction: false });
  }, 20_000);

  it('the control: shown, the wait ends at its cap, before the page answers, and the parts are given back', async () => {
    const page = await datePage(false);
    expect(await fillDateParts(page.target, '2025-04', { adapter: dateAdapter, root: page.root }))
      .toMatchObject({ wrote: false, reason: 'needs-your-click' });
  }, 20_000);
});

/** JazzHR's résumé question (jr6 JZ-4; jr6-doors.browser.test.ts's centroid, smaller): "Attach resume" shows the
 *  hidden upload wrapper, here ANSWER_MS after it is pressed. */
const RESUME = `<!doctype html><html><head><style>.none { display: none; }</style></head><body>
  <form id="form_submit_new_resume" method="post" action="about:blank#sent">
    <div id="resumator-resume"><label for="resumator-resume-value">Resume</label>
      <div id="resumator-resume-options"><a id="resumator-choose-upload" href="about:blank#upload">Attach resume</a></div>
      <div id="resumator-resume-upload-wrapper" class="none"><div id="resumator-resume-field">
        <input type="file" id="resumator-resume-value" name="resumator-resume-value"></div></div>
    </div>
  </form>
<script>
  document.getElementById('resumator-choose-upload').addEventListener('click', (event) => {
    event.preventDefault();
    setTimeout(() => document.getElementById('resumator-resume-upload-wrapper').classList.remove('none'), ${ANSWER_MS});
  });
</script></body></html>`;

/** The upload rule JazzHR declares, with its reveal (JZ-4). */
function jazzhr(): Adapter {
  const upload: UploadRule = { input: '#resumator-resume-value', control: '#resumator-choose-upload, #resumator-resume-field',
    area: '#resumator-resume', reveal: '#resumator-choose-upload', from: 'jr6 JZ-4, synthetic' };
  const config: AtsConfig = { ...JAZZHR_CONFIG, uploads: [upload] };
  return configuredAdapter(config);
}

async function resumePage(hidden: boolean) {
  const fixture = await loadFixture(document, RESUME, { width: 1280, height: 900 });
  if (hidden) hide(fixture);
  const input = () => fixture.doc.getElementById('resumator-resume-value') as HTMLInputElement;
  return { fixture, input };
}

describe("an upload's reveal, in a hidden document", () => {
  it('hears the input the page shows past the shown cap: revealed', async () => {
    const page = await resumePage(true);
    const started = timersStarted();
    expect(await revealUpload(jazzhr(), page.input(), page.input, undefined))
      .toEqual({ outcome: 'revealed', input: page.input() });
    expect(started).toContain(capFor(UPLOAD_REVEAL_CAP_MS, page.fixture.doc));
    expect(capFor(UPLOAD_REVEAL_CAP_MS, page.fixture.doc)).toBeGreaterThan(ANSWER_MS);
  }, 20_000);

  it('the control: shown, the wait ends at its cap before the page shows it: refused', async () => {
    const page = await resumePage(false);
    expect(await revealUpload(jazzhr(), page.input(), page.input, undefined)).toEqual({ outcome: 'refused', input: null });
  }, 20_000);
});

describe("an upload's confirmation, in a hidden document", () => {
  /** An adapter whose page shows the upload of any file done at once. */
  const confirms = { uploadState: () => 'confirmed' } as unknown as Adapter;

  it('waits up to the hidden cap for the page\'s word, where no cap is given; a given cap still first', async () => {
    const hidden = await resumePage(true);
    const shown = await resumePage(false);
    const hiddenCap = capFor(UPLOAD_CONFIRM_CAP_MS, hidden.fixture.doc);
    expect(hiddenCap).toBe(UPLOAD_CONFIRM_CAP_MS * 3);
    const started = timersStarted();
    expect(await awaitUpload(confirms, hidden.input(), 'resume.pdf', undefined)).toBe('confirmed');
    expect(started).toContain(hiddenCap);
    expect(started).not.toContain(UPLOAD_CONFIRM_CAP_MS);
    started.length = 0;
    expect(await awaitUpload(confirms, shown.input(), 'resume.pdf', undefined)).toBe('confirmed');
    expect(started).toContain(UPLOAD_CONFIRM_CAP_MS);
    expect(started).not.toContain(hiddenCap);
    started.length = 0;
    expect(await awaitUpload(confirms, hidden.input(), 'resume.pdf', undefined, { capMs: 1_234 })).toBe('confirmed');
    expect(started).toContain(1_234);
    expect(started).not.toContain(hiddenCap);
  }, 20_000);
});
