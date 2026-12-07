/*
 * 2026-12-06 (the owner: "job summary is not shown on some link"): a sidebar that opened by itself whose lookup the
 * worker held back (LOOKUP_ON_LOAD_LIMIT) shows the loading card, never nothing, and reads the card again when the
 * worker said (panel/job `retryMs`), on the page's frames (ui/page/frames.ts: a hidden page waits until it is shown).
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { PagePlatform } from '../../platform/types';
import { createFakeWorker, formPage, jobCard, manualClock, mount, settle, unmountAll } from '../ui.testkit';
import { useTabJob } from './job';

function Harness({ platform, clock }: { platform: PagePlatform; clock: ReturnType<typeof manualClock> }) {
  const { view } = useTabJob(platform, 5, { page: formPage(), connection: 'token-1', reports: [], clock });
  return <p data-view={view.state} data-card={view.state === 'shown' ? view.card.state : ''} />;
}

afterEach(() => unmountAll());

describe('a job card the worker held back (2026-12-06)', () => {
  it('shows loading, and reads the card again once the time the worker gave has passed', async () => {
    const worker = createFakeWorker();
    const answers = [
      { ok: true, data: { tabId: 5, card: null, retryMs: 5000 } },
      { ok: true, data: { tabId: 5, card: jobCard() } },
    ];
    let reads = 0;
    worker.on('panel/job', () => answers[Math.min(reads++, answers.length - 1)]);
    const clock = manualClock();
    const root = await mount(<Harness platform={worker.platform} clock={clock} />);
    await settle();
    const view = () => root.querySelector<HTMLElement>('[data-view]')!.dataset;
    expect([view().view, reads]).toEqual(['loading', 1]);
    clock.at = 4999;
    await clock.flush();
    await settle();
    expect([view().view, reads]).toEqual(['loading', 1]);
    clock.at = 5000;
    await clock.flush();
    await settle();
    expect([view().view, view().card, reads]).toEqual(['shown', 'answered', 2]);
    // Nothing more is waited for.
    clock.at = 20_000;
    await clock.flush();
    await settle();
    expect(reads).toBe(2);
  });

  it('stays hidden when the worker answers no card and no time to ask again', async () => {
    const worker = createFakeWorker();
    let reads = 0;
    worker.on('panel/job', () => {
      reads += 1;
      return { ok: true, data: { tabId: 5, card: null } };
    });
    const clock = manualClock();
    const root = await mount(<Harness platform={worker.platform} clock={clock} />);
    await settle();
    clock.at = 120_000;
    await clock.flush();
    await settle();
    expect([root.querySelector<HTMLElement>('[data-view]')!.dataset.view, reads]).toEqual(['hidden', 1]);
  });
});
