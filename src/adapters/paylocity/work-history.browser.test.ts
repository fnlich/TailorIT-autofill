/*
 * 2026-12-16 (the owner's Paylocity report, three screenshots of Work History 1 to 3: "I didn't write the address1,
 * address2 on each role on my profile, but this was filled with my home address1. this is issue. If this is mentioned
 * on profile, you should fill with them, but if not, you should leave it for user"; "`Currently Working Here` checkbox
 * shouldn't be selected on work history2, work history3. you should write as profile"): Paylocity's Work History and
 * Education groups are the adapter's repeatables (./config.ts HISTORY), so each group's fields are its own entry's, as
 * TailorIT's fill after the engine's (D9) plans them. On fixtures/synthetic/paylocity/work-history.html (synthetic:
 * shaped on the engine's selectors and the owner's screenshots; no capture shows these groups).
 */
import { afterEach, describe, expect, it } from 'vitest';
import html from '../../../fixtures/synthetic/paylocity/work-history.html?raw';
import profileJson from '../../../fixtures/profiles/alex-rivera.profile.json';
import sensitiveJson from '../../../fixtures/profiles/alex-rivera.sensitive.json';
import { NOW, testVocab } from '../../content/content.testkit';
import type { AutofillProfile, AutofillSensitive } from '../../contract/tailorit';
import { planFrame } from '../../core/plan/frame';
import { canonicalizeProfile } from '../../core/profile/canonicalize';
import type { Profile } from '../../core/types/profile';
import { DEFAULT_SETTINGS } from '../../core/types/settings';
import { loadFixture, removeFixtures } from '../../dom/fixture.testkit';
import { scan, toFieldSpec } from '../../dom/scan';
import { SNAPSHOT_VIEWPORT } from '../test/expectations.testkit';
import { paylocityAdapter } from './index';

afterEach(() => removeFixtures(document));

/** The golden profile with three jobs, as the owner's screenshots show them (the latest current, the two before it
 *  ended), only the oldest naming its own street address and phone, and a home address with a second line and a
 *  county, so a group that took the home address or the person's phone would show it. Made-up values only. */
function threeJobs(): Profile {
  const wire = structuredClone(profileJson) as unknown as AutofillProfile;
  const [base] = wire.experience;
  const job = (id: string, company: string, city: string, region: string, startDate: string, endDate: string | null,
    own: { address: string; phone: string }) => ({ ...base!, id, company, startDate, endDate, current: endDate === null,
    location: { city, region, country: 'US' }, address: own.address, phone: own.phone, website: '',
    reasonForLeaving: '' });
  wire.experience = [
    job('exp-northwind', 'Northwind Labs', 'Longmont', 'CO', '2024-07', null, { address: '', phone: '' }),
    job('exp-harbor', 'Harbor Reinsurance', 'Chesterfield', 'MO', '2020-09', '2024-06', { address: '', phone: '' }),
    job('exp-kestrel', 'Kestrel Pharmacy Services', 'St. Louis', 'MO', '2019-09', '2020-08',
      { address: '100 Market Street', phone: '+1 314 555 0100' }),
  ];
  wire.contact = { ...wire.contact, address: { ...wire.contact.address, line2: 'Unit 9', county: 'Travis' } };
  return canonicalizeProfile(wire, sensitiveJson as unknown as AutofillSensitive, testVocab(), NOW).profile;
}

/** The page's scan with the Paylocity adapter, its plan, and each field's outcome by its control's id. */
async function planned() {
  const { doc } = await loadFixture(document, html, SNAPSHOT_VIEWPORT);
  const root = paylocityAdapter.detect(doc)!.formRoot;
  const result = scan(root, paylocityAdapter, { platform: 'paylocity' });
  const output = planFrame({ specs: result.fields.map(toFieldSpec), canaries: [], profile: threeJobs(),
    sensitiveState: 'loaded', savedAnswers: [], settings: DEFAULT_SETTINGS, vocab: testVocab(), dryRun: false, now: NOW,
    posting: { company: 'Example Employer', location: 'Remote, US' },
    repeatables: [{ kind: 'experience', entries: null }, { kind: 'education', entries: null }] });
  const at = (id: string) => {
    const el = doc.getElementById(id);
    const field = result.fields.find((each) => result.target(each.key)?.control === el);
    if (field === undefined) throw new Error(`no field at #${id}`);
    const write = output.writes.find((each) => each.key === field.key);
    return { field, row: output.results.find((each) => each.key === field.key)!, write,
      text: write?.value.kind === 'text' ? write.value.text : undefined, asked: output.awaiting.includes(field.key) };
  };
  return { doc, root, at };
}

describe('Paylocity\'s Work History and Education groups (the owner\'s report of 2026-12-16)', () => {
  it('keys each group\'s fields by its own job or school, and the personal address by none', async () => {
    const { at } = await planned();
    for (const block of [0, 1, 2]) {
      for (const id of ['companyName', 'address1', 'address2', 'county', 'zip', 'phone', 'currentlyWorking']) {
        expect(at(`workHistory.${id}.${block}`).field.section, `${id} ${block}`).toEqual({ id: 'experience', block });
      }
    }
    expect(at('educationHistory.city.0').field.section).toEqual({ id: 'education', block: 0 });
    expect(at('public-site-address-address-1').field.section.block).toBeUndefined();
  });

  it('fills a job\'s address lines, county, zip and phone from that job alone, and leaves them where it holds none',
    async () => {
      const { at } = await planned();
      for (const block of [0, 1]) {
        for (const id of ['address1', 'address2', 'county', 'zip', 'phone']) {
          const each = at(`workHistory.${id}.${block}`);
          expect(each.write, `${id} ${block}`).toBeUndefined();
          expect(each.asked, `${id} ${block}`).toBe(false);
          expect(each.row.reason, `${id} ${block}`).toBe('no-profile-value');
        }
      }
      // The oldest job names its own street address and phone: they are its, and its second line, county and zip,
      // which the profile never holds for a job, are left.
      expect(at('workHistory.address1.2').text).toBe('100 Market Street');
      expect(at('workHistory.phone.2').text).toMatch(/314/);
      for (const id of ['address2', 'county', 'zip']) expect(at(`workHistory.${id}.2`).write, id).toBeUndefined();
      // Each job's own city; the school's own city; the home address in the personal section alone.
      expect([0, 1, 2].map((block) => at(`workHistory.city.${block}`).text))
        .toEqual(['Longmont', 'Chesterfield', 'St. Louis']);
      expect(at('educationHistory.city.0').text).toBe('Austin');
      expect(at('public-site-address-address-1').text).toBe('4417 Quillfeather Lane');
      expect(at('public-site-address-address-2').text).toBe('Unit 9');
      expect(at('public-site-address-county').text).toBe('Travis');
    });

  it('ticks Currently Working Here in the current job\'s group alone', async () => {
    const { doc, root, at } = await planned();
    expect(at('workHistory.currentlyWorking.0').write?.value).toEqual({ kind: 'check' });
    for (const block of [1, 2]) {
      const each = at(`workHistory.currentlyWorking.${block}`);
      expect(each.write, `${block}`).toBeUndefined();
      expect(each.row.category).toBe('experience.current');
    }
    // The repeatable's box, which the run's "I currently work here" pass reads (content/repeatables.ts currentJobRows).
    const [work] = paylocityAdapter.repeatables!(root);
    expect(work!.kind).toBe('experience');
    expect(work!.blocks().map((block) => work!.currentlyHere!(block)))
      .toEqual([0, 1, 2].map((block) => doc.getElementById(`workHistory.currentlyWorking.${block}`)));
    expect(work!.addButton()).toBeNull();
  });
});
