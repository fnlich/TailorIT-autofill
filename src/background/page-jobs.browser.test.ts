/*
 * 2026-12-06: "Add this job"'s in-page function (page-jobs.ts jobPageProbe) in a real layout engine: a page's JobPosting
 * data (JSON-LD, in a @graph too), else its og tags, heading and main text; the posting's HTML read as text in an inert
 * document; and it runs from its own source text, as Chrome serialises it.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { AUTOFILL_FROM_PAGE_LIMITS } from '../contract/tailorit';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { jobPageProbe } from './page-jobs';

const LIMITS = { title: AUTOFILL_FROM_PAGE_LIMITS.title, company: AUTOFILL_FROM_PAGE_LIMITS.company,
  location: AUTOFILL_FROM_PAGE_LIMITS.location, description: AUTOFILL_FROM_PAGE_LIMITS.description };

afterEach(() => removeFixtures(document));

const POSTING = JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: 'Ignored' },
  { '@type': 'JobPosting', title: 'Senior Backend Engineer', hiringOrganization: { '@type': 'Organization', name: 'Northwind' },
    jobLocation: [{ '@type': 'Place', address: { addressLocality: 'Austin', addressRegion: 'TX',
      addressCountry: { name: 'US' } } }],
    description: '<p>Build the <b>platform</b>.</p><img src="x" onerror="window.__probed = true">' }] });

describe("Add this job's in-page function (jobPageProbe)", () => {
  it("reads the page's JobPosting: its title, company, place and its description as text", async () => {
    const { doc } = await loadFixture(document, `<title>Careers</title><h1>Something else</h1>
      <script type="application/ld+json">${POSTING}</script><main><p>Page text</p></main>`);
    expect(jobPageProbe(LIMITS, doc)).toEqual({ title: 'Senior Backend Engineer', company: 'Northwind',
      location: 'Austin, TX, US', description: 'Build the platform.' });
    expect((doc.defaultView as unknown as { __probed?: boolean }).__probed).toBeUndefined();
  });

  it("falls back to the page's og tags, heading and main text, and says Remote for a remote posting", async () => {
    const { doc } = await loadFixture(document, `<meta property="og:site_name" content="Contoso">
      <title>Jobs</title><h1>Data Analyst</h1><main><p>Analyse   the data.</p></main>`);
    expect(jobPageProbe(LIMITS, doc)).toEqual({ title: 'Data Analyst', company: 'Contoso', location: '',
      description: 'Analyse the data.' });
    const remote = await loadFixture(document, `<script type="application/ld+json">${JSON.stringify({
      '@type': 'JobPosting', title: 'Writer', hiringOrganization: 'Fabrikam', jobLocationType: 'TELECOMMUTE',
      description: 'Write.' })}</script>`);
    expect(jobPageProbe(LIMITS, remote.doc)).toMatchObject({ title: 'Writer', company: 'Fabrikam', location: 'Remote' });
  });

  it('runs from its own source text, as Chrome serialises it: no closure, the same answer', async () => {
    const { doc } = await loadFixture(document, `<script type="application/ld+json">${POSTING}</script>`);
    // eslint-disable-next-line no-restricted-syntax -- rebuilt from its source text, as Chrome serialises it for executeScript
    const fresh = new Function(`return (${jobPageProbe.toString()});`)() as typeof jobPageProbe;
    expect(fresh(LIMITS, doc)).toEqual(jobPageProbe(LIMITS, doc));
  });
});
