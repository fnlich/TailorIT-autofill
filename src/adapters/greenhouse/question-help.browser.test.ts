// 2026-12-15 (the owner's Greenhouse screenshot: "… Do you currently reside in, or are you willing and able to relocate
// to, one of the states listed below before your start date?", its eligible states listed under the question):
// Greenhouse's help text under a question, its question-description, which the question's control names in
// aria-describedby, is the field's description, where the listed-states question reads its states (policy.ts
// inListedRegionValue).
import { afterEach, describe, expect, it } from 'vitest';
import figmaHtml from '../../../fixtures/greenhouse/figma-legacy-host.html?raw';
import { loadFixture, removeFixtures } from '../../dom/fixture.testkit';
import { scan } from '../../dom/scan';
import { SNAPSHOT_VIEWPORT } from '../test/expectations.testkit';
import { greenhouseAdapter } from './index';

describe("Greenhouse's help text under a question", () => {
  afterEach(() => removeFixtures(document));

  it("is the field's description, on a box of text and on a list", async () => {
    const fixture = await loadFixture(document, figmaHtml, SNAPSHOT_VIEWPORT);
    const root = greenhouseAdapter.detect(fixture.doc)!.formRoot;
    const fields = scan(root, greenhouseAdapter, { platform: 'greenhouse' }).fields;
    const described = (id: string) => fields.find((field) => field.idAttr === id)?.description;
    expect(described('question_12497120004')).toContain('Please share 3-4 sentences on why you want to join Figma');
    expect(described('question_12497121004')).toContain("If you'd like to, please let us know your pronouns.");
    // A list's own "Select..." is never its help text.
    const lists = fields.filter((field) => field.kind === 'combobox');
    expect(lists.length).toBeGreaterThan(3);
    expect(lists.filter((field) => field.description.includes('Select...')).map((field) => field.idAttr)).toEqual([]);
  });
});
