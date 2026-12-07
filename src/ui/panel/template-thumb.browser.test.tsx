/*
 * 2026-12-06 (the owner: "store them as image ... so extension does not include any template UI code (only have
 * image)"): a template's picture is one of the images TailorIT's own code drew, by its id (a resume template) or its
 * name (a system letter); the panel reads it through the worker (panel/templatePicture) once, and draws it on a canvas.
 * A template with no picture, or one that could not be read, is a blank page.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LETTER_TEMPLATE_PICTURES, RESUME_TEMPLATE_PICTURES, TEMPLATE_PICTURE_SIZE } from '../../shared/template-pictures';
import { createFakeWorker, mount, settle, TEST_TEMPLATE_PICTURE, unmountAll } from '../ui.testkit';
import { TemplateThumb, templatePictureOf, templatePictures } from './TemplateThumb';

afterEach(unmountAll);

describe('a template’s picture (2026-12-06)', () => {
  it('is the picture of a resume template by its id, and of a system letter by its name', () => {
    expect(templatePictureOf('resume', null, 'Resume’s own template')).toBe('resume-own');
    for (const id of RESUME_TEMPLATE_PICTURES) expect(templatePictureOf('resume', id, 'any name')).toBe(`resume-${id}`);
    // One TailorIT added since this build: a blank page.
    expect(templatePictureOf('resume', 'two-column-aurora', 'Aurora')).toBeNull();
    expect(templatePictureOf('coverLetter', null, 'No template')).toBe('letter-none');
    for (const [name, key] of Object.entries(LETTER_TEMPLATE_PICTURES)) {
      expect(templatePictureOf('coverLetter', crypto.randomUUID(), name, true)).toBe(`letter-${key}`);
    }
    expect(templatePictureOf('coverLetter', crypto.randomUUID(), 'Classic Professional', false)).toBe('letter-yours');
    // A system letter of another name, one no longer offered (whose it is not known), and a name like an object's own.
    expect(templatePictureOf('coverLetter', crypto.randomUUID(), 'Brand New Letter', true)).toBeNull();
    expect(templatePictureOf('coverLetter', crypto.randomUUID(), 'Classic Professional')).toBeNull();
    expect(templatePictureOf('coverLetter', crypto.randomUUID(), 'constructor', true)).toBeNull();
  });

  it('draws the picture the worker reads on its canvas, each picture read once', async () => {
    const fake = createFakeWorker();
    const pictures = templatePictures(fake.platform);
    expect(templatePictures(fake.platform)).toBe(pictures);
    const root = await mount(
      <div>
        <TemplateThumb kind="resume" id="two-column-cobalt" name="Cobalt" pictures={pictures} />
        <TemplateThumb kind="resume" id="two-column-cobalt" name="Cobalt" pictures={pictures} />
        <TemplateThumb kind="coverLetter" id={null} name="No template" pictures={pictures} />
      </div>);
    await vi.waitFor(() => expect(root.querySelectorAll('canvas[data-thumb-drawn]')).toHaveLength(3));
    const canvas = root.querySelector<HTMLCanvasElement>('canvas.tia-thumb')!;
    expect([canvas.width, canvas.height, canvas.getAttribute('aria-hidden'), canvas.dataset.thumb])
      .toEqual([TEMPLATE_PICTURE_SIZE.width, TEMPLATE_PICTURE_SIZE.height, 'true', 'resume-two-column-cobalt']);
    // The fake's picture is one white pixel, drawn over the whole canvas.
    expect([...canvas.getContext('2d')!.getImageData(160, 200, 1, 1).data]).toEqual([255, 255, 255, 255]);
    expect(fake.sentOfType('panel/templatePicture')).toEqual([
      { v: 1, type: 'panel/templatePicture', name: 'resume-two-column-cobalt' },
      { v: 1, type: 'panel/templatePicture', name: 'letter-none' }]);
  });

  it('leaves a blank page for a template with no picture, and for one that could not be read (asked again later)', async () => {
    const fake = createFakeWorker();
    fake.on('panel/templatePicture', () => ({ ok: false, error: 'unavailable' }));
    const pictures = templatePictures(fake.platform);
    const root = await mount(
      <div>
        <TemplateThumb kind="resume" id="two-column-aurora" name="Aurora" pictures={pictures} />
        <TemplateThumb kind="resume" id="modern" name="Modern" pictures={pictures} />
      </div>);
    await settle();
    expect([...root.querySelectorAll<HTMLElement>('canvas.tia-thumb')].map((thumb) => thumb.dataset.thumb))
      .toEqual(['blank', 'resume-modern']);
    expect(root.querySelectorAll('canvas[data-thumb-drawn]')).toHaveLength(0);
    expect(fake.sentOfType('panel/templatePicture')).toEqual([{ v: 1, type: 'panel/templatePicture', name: 'resume-modern' }]);
    unmountAll();
    fake.on('panel/templatePicture', () => ({ ok: true, data: { webp: TEST_TEMPLATE_PICTURE } }));
    const again = await mount(<TemplateThumb kind="resume" id="modern" name="Modern" pictures={pictures} />);
    await vi.waitFor(() => expect(again.querySelector('canvas[data-thumb-drawn]')).not.toBeNull());
    expect(fake.sentOfType('panel/templatePicture')).toHaveLength(2);
  });
});
