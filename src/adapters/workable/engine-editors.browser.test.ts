/*
 * Workable's Education and Experience editors at the end of a fill, 2026-12-11 (engine/README.md "Changes since v4.0";
 * engine/src/sites/workable/operations.ts closeUnusedSectionEditor): the owner's report, Submit answered "You have
 * unsaved changes. Please save them, in order to proceed." while an editor was left open. On the capture
 * (fixtures/workable/labella-education-editor.html) the Education editor is open as loaded, with its Update
 * (data-ui=save-section) and Cancel (data-ui=cancel-section), and Experience shows its "+ Add" (data-ui=add-section).
 * The page's answers to a press are the test's own, as live Workable draws them (src/adapters/workable/index.ts's
 * header): "+ Add" draws one editor and is disabled while it is open, and an editor's Cancel takes it away.
 */
import { afterEach, describe, expect, it } from 'vitest';
import editorHtml from '../../../fixtures/workable/labella-education-editor.html?raw';

interface OperationsModule {
  preclickAddButtons(options?: { timeoutMs?: number }): Promise<boolean>;
  addExperience(options?: { timeoutMs?: number }): Promise<boolean>;
  closeUnusedEducationEditor(options?: { timeoutMs?: number }): Promise<boolean>;
  closeUnusedExperienceEditor(options?: { timeoutMs?: number }): Promise<boolean>;
}

/** Page scripts the tools' typecheck does not read (a glob: Vite finds the module, and what it imports, before the
 *  tests run). */
const ENGINE = import.meta.glob(['../../../engine/src/sites/workable/operations.ts']);
async function operations(): Promise<OperationsModule> {
  const load = ENGINE['../../../engine/src/sites/workable/operations.ts'];
  if (load === undefined) throw new Error('no engine module sites/workable/operations');
  return await load() as OperationsModule;
}

const mounted: HTMLElement[] = [];

/** The capture's application form, mounted in this page. */
function mountForm(): HTMLElement {
  const form = new DOMParser().parseFromString(editorHtml, 'text/html').querySelector('[data-ui="application-form"]');
  if (form === null) throw new Error('no application form in the capture');
  const host = document.createElement('div');
  host.setHTMLUnsafe(form.outerHTML);
  document.body.append(host);
  mounted.push(host);
  return host;
}

/** Answers the form's presses as live Workable does: "+ Add" draws an editor (the capture's own Education editor) at
 *  the top of its section's list and is disabled while it is open; an editor's Cancel takes it away. With `bare`, the
 *  editor "+ Add" draws shows no field yet (a page slower than the fill's wait). Answers the presses, as "<section>
 *  <button>". */
function answerPresses(form: HTMLElement, { bare = false } = {}): string[] {
  const presses: string[] = [];
  const editor = form.querySelector('[data-ui="education"] li:has([data-ui="editor"])');
  if (editor === null) throw new Error('no open editor in the capture');
  form.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    const section = button?.closest('[data-ui="education"], [data-ui="experience"]');
    if (!button || !section) return;
    presses.push(`${section.getAttribute('data-ui') ?? ''} ${button.dataset.ui ?? ''}`);
    if (button.dataset.ui === 'add-section') {
      const list = section.querySelector('ul') ?? section.appendChild(document.createElement('ul'));
      const drawn = editor.cloneNode(true) as Element;
      if (bare) for (const field of drawn.querySelectorAll('input, textarea, select')) field.remove();
      list.prepend(drawn);
      button.disabled = true;
    } else if (button.dataset.ui === 'cancel-section') {
      button.closest('li')?.remove();
      const add = section.querySelector<HTMLButtonElement>('[data-ui="add-section"]');
      if (add !== null) add.disabled = false;
    }
  });
  return presses;
}

const editorOf = (form: HTMLElement, section: string) => form.querySelector(`[data-ui="${section}"] [data-ui="editor"]`);

afterEach(() => {
  for (const host of mounted.splice(0)) host.remove();
});

describe("Workable's editors a fill leaves", () => {
  it('presses the Cancel of the editor its own "+ Add" opened, where it puts no entry in it', async () => {
    const form = mountForm();
    const presses = answerPresses(form);
    const engine = await operations();
    expect(await engine.preclickAddButtons()).toBe(true);
    // Education's editor was open as loaded: no press; Experience's "+ Add" opened one.
    expect(presses).toEqual(['experience add-section']);
    expect(editorOf(form, 'experience')).not.toBeNull();

    expect(await engine.closeUnusedExperienceEditor()).toBe(true);
    expect(presses).toEqual(['experience add-section', 'experience cancel-section']);
    expect(editorOf(form, 'experience')).toBeNull();
    // Nothing more to close: nothing pressed.
    expect(await engine.closeUnusedExperienceEditor()).toBe(true);
    expect(presses).toHaveLength(2);
  });

  it('never closes an editor the person had open', async () => {
    const form = mountForm();
    const presses = answerPresses(form);
    const engine = await operations();
    expect(await engine.preclickAddButtons()).toBe(true);
    expect(await engine.closeUnusedEducationEditor()).toBe(false);
    expect(presses).not.toContain('education cancel-section');
    expect(editorOf(form, 'education')).not.toBeNull();
  });

  it('never closes an editor that holds an entry', async () => {
    const form = mountForm();
    const presses = answerPresses(form);
    const engine = await operations();
    expect(await engine.preclickAddButtons()).toBe(true);
    // The fill puts an entry in the editor its "+ Add" opened.
    expect(await engine.addExperience()).toBe(true);
    expect(await engine.closeUnusedExperienceEditor()).toBe(false);
    expect(presses).toEqual(['experience add-section']);
    expect(editorOf(form, 'experience')).not.toBeNull();
  });

  it('still closes an editor its "+ Add" opened whose fields came after its wait, as a fill that ends early does',
    async () => {
      const form = mountForm();
      const presses = answerPresses(form, { bare: true });
      const engine = await operations();
      // The form is not ready to read (2026-12-14: workable.ts closeEditorsLeftUnused closes what the press opened).
      expect(await engine.preclickAddButtons({ timeoutMs: 50 })).toBe(false);
      expect(editorOf(form, 'experience')).not.toBeNull();
      expect(await engine.closeUnusedExperienceEditor()).toBe(true);
      expect(presses).toEqual(['experience add-section', 'experience cancel-section']);
      expect(editorOf(form, 'experience')).toBeNull();
      // The person's own editor stays.
      expect(editorOf(form, 'education')).not.toBeNull();
    });
});
