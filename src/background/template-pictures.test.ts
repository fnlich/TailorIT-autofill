/*
 * 2026-12-06: panel/templatePicture, a template's picture read from the extension's own package: its bytes answered
 * as base64 (the answer's schema holds), only a file of the list (the message's schema), and `unavailable` for a file
 * the package lacks, one too large, or one that is no WebP.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { PAGE_ANSWER_SCHEMAS, PageMessageSchema } from '../messaging/page-schemas';
import { TEMPLATE_PICTURES } from '../shared/template-pictures';
import { createTemplatePictures } from './template-pictures';

const PUBLIC = join(import.meta.dirname, '..', '..', 'public');

describe('panel/templatePicture (2026-12-06)', () => {
  it('answers a listed picture as its WebP bytes, read from the package', async () => {
    const packaged = vi.fn(async (path: string) => new Uint8Array(readFileSync(join(PUBLIC, path))));
    const answer = await createTemplatePictures({ packaged }).picture({ v: 1, type: 'panel/templatePicture',
      name: 'resume-two-column-cobalt' });
    expect(packaged).toHaveBeenCalledWith('templates/resume-two-column-cobalt.webp');
    expect(answer.ok).toBe(true);
    const data = answer.ok ? answer.data : null;
    expect(PAGE_ANSWER_SCHEMAS['panel/templatePicture'].safeParse(data).success).toBe(true);
    expect(Buffer.from(data?.webp ?? '', 'base64')).toEqual(readFileSync(join(PUBLIC, 'templates', 'resume-two-column-cobalt.webp')));
  });

  it('ships every listed picture, each within the answer’s limit', () => {
    for (const name of TEMPLATE_PICTURES) {
      const bytes = readFileSync(join(PUBLIC, 'templates', `${name}.webp`));
      expect(bytes.subarray(8, 12).toString('latin1'), name).toBe('WEBP');
      expect(PAGE_ANSWER_SCHEMAS['panel/templatePicture'].safeParse({ webp: bytes.toString('base64') }).success, name)
        .toBe(true);
    }
  });

  it('asks only for a picture of the list', () => {
    expect(PageMessageSchema.safeParse({ v: 1, type: 'panel/templatePicture', name: 'letter-none' }).success).toBe(true);
    for (const name of ['../manifest', 'manifest.json', 'resume-unknown', '']) {
      expect(PageMessageSchema.safeParse({ v: 1, type: 'panel/templatePicture', name }).success, name).toBe(false);
    }
  });

  it('answers unavailable for a file the package lacks, one too large, or one that is no WebP', async () => {
    const message = { v: 1, type: 'panel/templatePicture', name: 'letter-none' } as const;
    const answers = await Promise.all([null, new Uint8Array(70 * 1024).fill(1), new TextEncoder().encode('<svg></svg>')]
      .map((bytes) => createTemplatePictures({ packaged: async () => bytes }).picture(message)));
    expect(answers).toEqual([0, 1, 2].map(() => ({ ok: false, error: 'unavailable' })));
  });
});
