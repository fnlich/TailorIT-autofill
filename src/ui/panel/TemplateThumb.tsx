/*
 * 2026-12-06 (the owner: "make template image correctly and store them as image so that can be user-friendly. so
 * extension does not include any template UI code (only have image)"): each template's picture is an image TailorIT's
 * own code drew (scripts/template-images.mjs: its sample resume on each resume template, as its PDF prints it; each
 * system letter as its Generate dialog previews it), shipped as public/templates/<name>.webp and listed in
 * shared/template-pictures.ts. The panel holds no drawing of a template: it shows the image, or a blank page.
 * - Which picture: a resume template by its id ("My resume's own template" its own); a system letter by its name (each
 *   server gives TailorIT's letters ids of its own), "No template" its own, a person's own letter one for them all. A
 *   template with no picture (one TailorIT added since this build, or one no longer offered): the blank page.
 * - How it gets here: the worker reads the file from the package (panel/templatePicture) and the panel draws its bytes
 *   on a <canvas>. In the sidebar on a job page no page's CSP governs a canvas (an <img>'s data: or blob: address it
 *   may block), and no file is web-accessible for a page to probe; the side panel draws the same way. Each picture is
 *   read once a panel (templatePictures' cache).
 * Decorative: the name beside it says what it is.
 */
import { useEffect, useRef, useState } from 'react';
import type { TailorKind } from '../../messaging/page-schemas';
import {
  LETTER_TEMPLATE_PICTURES, RESUME_TEMPLATE_PICTURES, TEMPLATE_PICTURE_SIZE, TEMPLATE_PICTURES, type TemplatePictureName,
} from '../../shared/template-pictures';
import { request, type PageTransport } from '../page/request';

/** Reads a picture and decodes it; null where it could not be read or drawn. */
export type TemplatePictures = (name: TemplatePictureName) => Promise<ImageBitmap | null>;

/** A template's picture (module header): null for the blank page. `system`: a letter is one of TailorIT's own
 *  (undefined: not known, as for one no longer offered). */
export function templatePictureOf(kind: TailorKind, id: string | null, name: string, system?: boolean):
  TemplatePictureName | null {
  const named = (picture: string) => (TEMPLATE_PICTURES as readonly string[]).includes(picture)
    ? picture as TemplatePictureName : null;
  if (kind === 'resume') {
    if (id === null) return 'resume-own';
    return RESUME_TEMPLATE_PICTURES.includes(id) ? named(`resume-${id}`) : null;
  }
  if (id === null) return 'letter-none';
  if (system === false) return 'letter-yours';
  const key = system === true && Object.hasOwn(LETTER_TEMPLATE_PICTURES, name) ? LETTER_TEMPLATE_PICTURES[name] : undefined;
  return key === undefined ? null : named(`letter-${key}`);
}

const loaders = new WeakMap<PageTransport, TemplatePictures>();

/** The pictures over `platform` (the same function for the same platform, so a picture is read once). */
export function templatePictures(platform: PageTransport): TemplatePictures {
  const known = loaders.get(platform);
  if (known !== undefined) return known;
  const read = new Map<TemplatePictureName, Promise<ImageBitmap | null>>();
  const load: TemplatePictures = (name) => {
    let picture = read.get(name);
    if (picture === undefined) {
      picture = (async () => {
        const answer = await request(platform, { v: 1, type: 'panel/templatePicture', name });
        if (!answer.ok) return null;
        try {
          const bytes = Uint8Array.from(atob(answer.data.webp), (char) => char.charCodeAt(0));
          return await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
        } catch {
          return null;
        }
      })();
      // A picture that could not be read is asked for again the next time it shows.
      void picture.then((bitmap) => {
        if (bitmap === null) read.delete(name);
      });
      read.set(name, picture);
    }
    return picture;
  };
  loaders.set(platform, load);
  return load;
}

/** A template's picture (module header). */
export function TemplateThumb({ kind, id, name, system, pictures }: { kind: TailorKind; id: string | null; name: string;
  system?: boolean; pictures: TemplatePictures }) {
  const picture = templatePictureOf(kind, id, name, system);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState<TemplatePictureName | null>(null);
  useEffect(() => {
    const node = canvas.current;
    const context = node?.getContext('2d') ?? null;
    if (picture === null || node === null || context === null) return undefined;
    let live = true;
    void pictures(picture).then((bitmap) => {
      if (!live || bitmap === null) return;
      context.drawImage(bitmap, 0, 0, node.width, node.height);
      setDrawn(picture);
    });
    return () => {
      live = false;
      // Another picture (or none) next: the blank page until it is drawn.
      context.clearRect(0, 0, node.width, node.height);
    };
  }, [picture, pictures]);
  return (
    <canvas ref={canvas} className="tia-thumb" width={TEMPLATE_PICTURE_SIZE.width} height={TEMPLATE_PICTURE_SIZE.height}
      aria-hidden="true" data-thumb={picture ?? 'blank'} data-thumb-drawn={picture !== null && drawn === picture ? '' : undefined} />
  );
}
