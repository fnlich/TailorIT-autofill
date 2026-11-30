/*
 * v3.9.2 (TailorIT's plan E5-d X1; the owner: "greenhouse, or ashby embedded job should be applied by auto-fill
 * extension as well"): a queued task whose address is a Greenhouse embed form (TailorIT hands the agent a board's own
 * form as it is, for a board that lives on its company's own site) is opened as given, both runs alike (Run auto-apply,
 * the Queue tab), under the same application key as the posting's job page; any other task as before. The Greenhouse
 * embed's own confirmation page reads as that posting's confirmation (X2), so its Submit is confirmed as on the job page.
 */
import { describe, expect, it } from 'vitest';
import { applicationOf } from '../adapters';
import { agentApplicationUrl, queueApplicationUrl } from '../contract/tailorit';
import { embedFormAddress } from '../contract/tailorit-extension';
import { agentAddressOf, queueAddressOf } from './agent';

const EMBED = 'https://job-boards.greenhouse.io/embed/job_app?for=northwindlabs&token=5540001';
const JOB_PAGE = 'https://job-boards.greenhouse.io/northwindlabs/jobs/5540001';
const keyOf = (url: string) => applicationOf(new URL(url))?.applicationKey ?? null;

describe('a task’s Greenhouse embed form, opened as given (v3.9.2, X1)', () => {
  // Undo proof: drop agent.ts's givenForm and both runs open the job page, which redirects to the company's page.
  it('opens the embed form itself, keyed as the posting’s job page, in both runs', () => {
    // The contract's rule names the job page (pinned, unchanged): what an older extension opens.
    expect(agentApplicationUrl(EMBED)).toBe(JOB_PAGE);
    const key = keyOf(JOB_PAGE);
    expect(key).toMatch(/^greenhouse:/);
    expect(agentAddressOf(EMBED)).toEqual({ address: EMBED, applicationKey: key });
    expect(queueAddressOf(EMBED)).toEqual(queueApplicationUrl(EMBED) === null ? null : { address: EMBED, applicationKey: key });
    // A validityToken, or any other parameter, is left out; the board and the posting stay.
    expect(agentAddressOf(`${EMBED}&validityToken=made-up-token&gh_src=x`)).toEqual({ address: EMBED, applicationKey: key });
    // The legacy host is opened on the one Greenhouse answers today.
    expect(agentAddressOf('https://boards.greenhouse.io/embed/job_app?for=northwindlabs&token=5540001'))
      .toEqual({ address: EMBED, applicationKey: key });
  });

  it('opens every other task as before', () => {
    expect(agentAddressOf(JOB_PAGE)).toEqual({ address: JOB_PAGE, applicationKey: keyOf(JOB_PAGE) });
    const lever = 'https://jobs.lever.co/northwind/0b9f2d3e-1c4a-4e8b-9a7d-5f6e3c2b1a00';
    expect(agentAddressOf(lever)).toEqual({ address: `${lever}/apply`, applicationKey: keyOf(`${lever}/apply`) });
    const ashby = 'https://jobs.ashbyhq.com/northwind/0b9f2d3e-1c4a-4e8b-9a7d-5f6e3c2b1a00';
    expect(agentAddressOf(ashby)?.address).toBe(agentApplicationUrl(ashby));
    // An embed naming no board: as the contract's rule has it, as before.
    const bare = 'https://job-boards.greenhouse.io/embed/job_app?token=5540001';
    expect(embedFormAddress(bare)).toBeNull();
    expect(agentAddressOf(bare)?.address ?? null).toBe(agentApplicationUrl(bare));
    // A company's own page naming a posting, and an EU board, are still nothing the agent opens.
    expect(agentAddressOf('https://www.northwind.example/careers?gh_jid=5540002')).toBeNull();
    expect(agentAddressOf('https://job-boards.eu.greenhouse.io/embed/job_app?for=northwindlabs&token=5540003')).toBeNull();
  });

  it('reads only a whole embed form: https, Greenhouse’s host, one board and one numeric posting', () => {
    for (const url of [
      'http://job-boards.greenhouse.io/embed/job_app?for=northwindlabs&token=5540001',
      'https://job-boards.greenhouse.io:8443/embed/job_app?for=northwindlabs&token=5540001',
      'https://user@job-boards.greenhouse.io/embed/job_app?for=northwindlabs&token=5540001',
      'https://job-boards.greenhouse.io.example/embed/job_app?for=northwindlabs&token=5540001',
      'https://job-boards.greenhouse.io/embed/job_board?for=northwindlabs&token=5540001',
      'https://job-boards.greenhouse.io/embed/job_app?for=northwindlabs&token=55a',
      'https://job-boards.greenhouse.io/embed/job_app?for=north%20wind&token=5540001',
      'https://job-boards.greenhouse.io/embed/job_app?for=a&for=b&token=5540001',
      'https://job-boards.greenhouse.io/embed/job_app?for=northwindlabs&token=1&token=2',
      'not a url',
    ]) expect(embedFormAddress(url), url).toBeNull();
    expect(embedFormAddress(`${EMBED.replace('/job_app', '/job_app/')}`)).toBe(EMBED);
  });
});

describe('the Greenhouse embed’s confirmation page (v3.9.2, X2)', () => {
  // Undo proof: drop greenhouse/url.ts's confirmation branch for /embed/job_app and the page names no posting.
  it('reads /embed/job_app/confirmation as the posting’s page after submitting, under its key', () => {
    const page = applicationOf(new URL('https://job-boards.greenhouse.io/embed/job_app/confirmation?for=northwindlabs&token=5540001'));
    expect(page).toMatchObject({ platform: 'greenhouse', page: 'confirmation', applicationKey: keyOf(EMBED) });
    expect(keyOf(EMBED)).toBe(keyOf(JOB_PAGE));
    // A confirmation naming no posting, or deeper, is none.
    expect(applicationOf(new URL('https://job-boards.greenhouse.io/embed/job_app/confirmation?for=northwindlabs'))?.page)
      .not.toBe('confirmation');
    expect(applicationOf(new URL('https://job-boards.greenhouse.io/embed/job_app/confirmation/x?for=northwindlabs&token=5540001'))
      ?.page).not.toBe('confirmation');
  });
});
