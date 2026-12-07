/*
 * 2026-12-06 (the owner: "make template image correctly and store them as image so that can be user-friendly. so
 * extension does not include any template UI code (only have image)"): panel/templatePicture, one of the template
 * pictures TailorIT's own code drew (scripts/template-images.mjs: public/templates/<name>.webp, listed in
 * shared/template-pictures.ts), read from the extension's own package and answered as its bytes.
 * Why the worker reads it: the sidebar on a job page is the content script, which may read no file of the package
 * that is not web-accessible (and none of these is: no page can probe for them), and draws them on a canvas from their
 * bytes, which no page's CSP governs. The side panel asks the same way, so both draw one way.
 * The name is one of the list's (the message's schema), so no other file of the package can be asked for; nothing is
 * fetched from the network, and nothing of the person is read.
 */
import { ok, refuse, type Answer } from '../messaging/envelope';
import type { TemplatePictureAnswer } from '../messaging/page-schemas';
import type { PageMessage } from '../messaging/schemas';
import { TEMPLATE_PICTURE_MAX_BYTES } from '../shared/template-pictures';
import { toBase64 } from './bytes';

type Of<T extends PageMessage['type']> = Extract<PageMessage, { type: T }>;

/** WebP's signature: "RIFF", four bytes of length, "WEBP". */
function isWebp(bytes: Uint8Array): boolean {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  return bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
}

export function createTemplatePictures(deps: { packaged(path: string): Promise<Uint8Array | null> }) {
  return {
    /** The picture's bytes; `unavailable` where the package has no such picture or it is not one. */
    async picture(message: Of<'panel/templatePicture'>): Promise<Answer<TemplatePictureAnswer>> {
      const bytes = await deps.packaged(`templates/${message.name}.webp`);
      if (bytes === null || bytes.length > TEMPLATE_PICTURE_MAX_BYTES || !isWebp(bytes)) return refuse('unavailable');
      return ok({ webp: toBase64(bytes) });
    },
  };
}
