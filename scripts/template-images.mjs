// 2026-12-06 (the owner: "make template image correctly and store them as image ... so extension does not include any
// template UI code (only have image)"): renders the picture of every template TailorIT offers, with TailorIT's own code,
// into public/templates/*.webp, and lists them in src/shared/template-pictures.ts (generated: do not edit it by hand).
// - A resume template: TailorIT's sample resume (packages/resume-templates SAMPLE_RESUME, the one its own template cards
//   draw) on that template, drawn by its print renderer (renderResumeHtml) with the template's own fonts, measured and
//   paginated as the API's PDF export does (apps/api/src/features/resumes/export.ts), and its first page captured.
// - A system letter template: TailorIT's starter (apps/api/static/letter-templates, as the API seeds it) as the web
//   app's Generate dialog previews it (apps/web/src/features/cover-letter-editor/TemplatePreview.tsx, its blocks from
//   previewBlocks.ts): the template's font, its alignment and its {{VARIABLE}} chips on a sheet of paper.
// - "My resume's own template", "No template" and a person's own letter template: the web app's pictures of each
//   (apps/web/src/features/autofill/profile/TemplateSections.tsx, TemplatePreview's outline).
// Each is captured with Playwright's Chromium and saved as WebP, PICTURE_WIDTH × PICTURE_HEIGHT (a US Letter page).
// Run by hand when TailorIT's templates change; the pictures and the list are committed, and scripts/check-build.mjs
// checks every build ships each listed picture at its size.
// Usage: npm run template-images [-- TailorIT checkout], or node scripts/template-images.mjs [checkout]; the checkout
// is ../TailorIT by default.
// It runs itself again under the checkout's own tsx (TailorIT's sources are TypeScript and React), and changes nothing
// in the checkout.
/* global document, atob, btoa, createImageBitmap, Blob, OffscreenCanvas -- inside page.evaluate: Chromium's own */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const TAILORIT = resolve(process.argv[2] ?? join(ROOT, '..', 'TailorIT'));
const OUT = join(ROOT, 'public', 'templates');
const LIST = join(ROOT, 'src', 'shared', 'template-pictures.ts');
/** The pictures' size in pixels: twice the largest the panel draws them (160 CSS px wide), a US Letter page's shape. */
const PICTURE_WIDTH = 320;
const PICTURE_HEIGHT = 414;
const WEBP_QUALITY = 0.86;
/** The most a picture may hold: a larger one fails the run (a smaller quality, or a simpler sample, then). */
const MAX_BYTES = 64 * 1024;
const CHILD = 'TIA_TEMPLATE_IMAGES_CHILD';

if (process.env[CHILD] !== '1') {
  const tsx = join(TAILORIT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (!existsSync(tsx)) {
    console.error(`No TailorIT checkout with its dependencies installed at ${TAILORIT} (looked for ${tsx}).`);
    process.exit(1);
  }
  const run = spawnSync(process.execPath, [tsx, '--tsconfig', join(TAILORIT, 'packages', 'resume-templates', 'tsconfig.json'),
    import.meta.filename, TAILORIT], { stdio: 'inherit', env: { ...process.env, [CHILD]: '1' } });
  process.exit(run.status ?? 1);
}

// ── Under TailorIT's tsx ──
const { chromium } = await import('@playwright/test');
const { paint } = await import('./proc.mjs');
const at = (path) => pathToFileURL(join(TAILORIT, path)).href;
const shared = await import(at('packages/shared/src/index.ts'));
const templates = await import(at('packages/resume-templates/src/index.ts'));
const server = await import(at('packages/resume-templates/src/server.tsx'));
const fonts = await import(at('apps/api/src/core/fonts.ts'));
const starters = await import(at('apps/api/src/features/cover-letter-templates/seed.ts'));
const preview = await import(at('apps/web/src/features/cover-letter-editor/previewBlocks.ts'));
const letterFonts = await import(at('packages/shared/src/letters/constants.ts'));
const web = createRequire(join(TAILORIT, 'apps', 'web', 'package.json'));
const { createElement } = await import(pathToFileURL(web.resolve('react')).href);
const { renderToStaticMarkup } = await import(pathToFileURL(web.resolve('react-dom/server')).href);
const { FileTextIcon } = await import(at('node_modules/@phosphor-icons/react/dist/ssr/FileText.es.js'));
const commit = spawnSync('git', ['-C', TAILORIT, 'log', '-1', '--format=%h %cs'], { encoding: 'utf8' }).stdout.trim();

// The web app's colours and sizes (apps/web/src/styles/globals.css), for the pictures it draws itself.
const WEB = {
  primarySoft: '#e8eafb', primaryInk: '#2a3196', surface: '#ffffff', surfaceLow: '#f8f9fb', borderStrong: '#c3c7d6',
  foreground: '#191c2b', muted: '#565b70', radiusTag: '4px', radiusControl: '6px', shadowCard: '0 1px 2px rgb(23 28 56 / 0.06)',
};
/** The web app's sans (IBM Plex Sans through next/font) is not among the API's bundled faces: Inter stands for it. */
const SANS = "'Inter', ui-sans-serif, system-ui, sans-serif";
const sansCss = fonts.fontFaceCss(['Inter'], 'data', { variableRanges: true });
/** A string literal in single quotes. */
const quote = (text) => `'${String(text).replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
/** A list's lines, each indented and ending in a comma. */
const lines = (items) => items.map((item) => `  ${item},`).join('\n');
const escape = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const page = (css, body) => '<!doctype html><html lang="en"><head><meta charset="utf-8">'
  + `<style>html,body{margin:0;padding:0}${css}</style></head><body>${body}</body></html>`;

const BOX_HEIGHTS = () => Array.from(document.querySelectorAll('[data-rt-box]'),
  (box) => [box.getAttribute('data-rt-box') || '', box.getBoundingClientRect().height]);

mkdirSync(OUT, { recursive: true });
for (const file of readdirSync(OUT)) if (file.endsWith('.webp')) rmSync(join(OUT, file));
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const written = [];
const sizes = [];

/** Shrinks a PNG capture to the picture's size (Chromium's high-quality resampling) and saves it as WebP. */
async function save(name, png) {
  const encoder = await browser.newPage();
  try {
    const webp = await encoder.evaluate(async ({ png: base64, width, height, quality }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }),
        { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      if (context === null) throw new Error('Chromium gave no 2D canvas');
      context.drawImage(bitmap, 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
      if (blob.type !== 'image/webp') throw new Error(`Chromium encoded ${blob.type}, not WebP`);
      const out = new Uint8Array(await blob.arrayBuffer());
      let text = '';
      for (const byte of out) text += String.fromCharCode(byte);
      return btoa(text);
    }, { png: png.toString('base64'), width: PICTURE_WIDTH, height: PICTURE_HEIGHT, quality: WEBP_QUALITY });
    const path = join(OUT, `${name}.webp`);
    const bytes = Buffer.from(webp, 'base64');
    if (bytes.length > MAX_BYTES) throw new Error(`${name} is ${bytes.length} bytes, over ${MAX_BYTES}`);
    writeFileSync(path, bytes);
    written.push(name);
    sizes.push(bytes.length);
    console.log(paint('green', `✓ ${path} (${bytes.length} bytes)`));
  } finally {
    await encoder.close();
  }
}

/**
 * Captures `html` laid out `width` × `height` CSS pixels at `scale`.
 * @param {string} html @param {number} width @param {number} height @param {number} scale
 * @param {'screen' | 'print'} [media]
 */
async function capture(html, width, height, scale, media = 'screen') {
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  try {
    await tab.emulateMedia({ media });
    await tab.setContent(html, { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready.then(() => undefined));
    return await tab.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } });
  } finally {
    await tab.close();
  }
}

try {
  // ── The resume templates: the sample resume on each, its first page as the PDF prints it ──
  const resumeIds = [...shared.RESUME_TEMPLATE_IDS];
  for (const templateId of resumeIds) {
    const document = shared.normalizeResumeDocument({ templateId }, templates.SAMPLE_RESUME);
    const layout = templates.layoutResume(document, 'static');
    const fontCss = fonts.resumeFontFaceCss({ pairId: layout.view.design.fontPairId }, 'data', JSON.stringify(document));
    const html = (plan) => server.renderResumeHtml({ document, plan, fontCss, title: shared.RESUME_TEMPLATES[templateId].name });
    const { pageWidth, pageHeight } = layout.geometry;
    // The measuring pass, as the API's (core/pdf/pool.ts measure): print media, at the page's width, its fonts in.
    const measure = await browser.newPage({ viewport: { width: Math.ceil(pageWidth), height: 1000 }, deviceScaleFactor: 1 });
    let heights;
    try {
      await measure.emulateMedia({ media: 'print' });
      await measure.setContent(html(null), { waitUntil: 'load' });
      await measure.evaluate(() => document.fonts.ready.then(() => undefined));
      heights = Object.fromEntries(await measure.evaluate(BOX_HEIGHTS));
    } finally {
      await measure.close();
    }
    const plan = templates.paginateResume(layout, heights);
    await save(`resume-${templateId}`, await capture(html(plan), Math.round(pageWidth), Math.round(pageHeight), 1, 'print'));
  }

  // ── "My resume's own template" (TemplateSections.tsx OwnTemplatePicture), at a card's size ──
  const CARD = { width: PICTURE_WIDTH / 2, height: PICTURE_HEIGHT / 2 };
  const pictureOf = (icon, words) => page(sansCss + `body{width:${CARD.width}px;height:${CARD.height}px;display:flex;`
    + `flex-direction:column;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;padding:0 16px;`
    + `background:${WEB.surfaceLow};text-align:center;font-family:${SANS}}`
    + `svg{color:${WEB.primaryInk}}span{font-size:12px;line-height:16px;color:${WEB.muted}}`,
  `${icon}<span>${escape(words)}</span>`);
  const fileIcon = renderToStaticMarkup(createElement(FileTextIcon, { size: 28 }));
  await save('resume-own', await capture(pictureOf(fileIcon, "Your resume's own template"), CARD.width, CARD.height, 2));

  // ── The letters: TemplatePreview's sheet, drawn at the width the web app's cards draw it (340 px) ──
  const LETTER = { width: 340, height: Math.round((340 * 1056) / 816) };
  const paperCss = (family) => `body{width:${LETTER.width}px;height:${LETTER.height}px;background:${WEB.surfaceLow};`
    + 'overflow:hidden}'
    + `.paper{box-sizing:border-box;height:100%;overflow:hidden;border-radius:${WEB.radiusControl};background:${WEB.surface};`
    + `padding:16px 20px;font-size:13px;line-height:1.55;color:${WEB.foreground};box-shadow:${WEB.shadowCard};`
    + `font-family:${family}}`
    + 'p{margin:0;min-height:1.55em;overflow-wrap:break-word}.gap{margin-top:6px}'
    + '.heading{font-size:15px;font-weight:700}.item{padding-left:16px;text-indent:-12px}'
    + `.chip{margin:0 1px;border-radius:${WEB.radiusTag};background:${WEB.primarySoft};padding:1px 6px;font-size:0.85em;`
    + `font-weight:500;white-space:nowrap;color:${WEB.primaryInk}}`;
  const letterHtml = (template) => {
    const blocks = preview.templatePreviewBlocks(starters.starterHtml(template));
    const body = blocks.map((block, index) => {
      const classes = [block.kind === 'heading' ? 'heading' : block.kind === 'item' ? 'item' : '',
        index > 0 && block.parts.length > 0 ? 'gap' : ''].filter(Boolean).join(' ');
      const parts = block.parts.map((part) => ('variable' in part
        ? `<span class="chip">{{${escape(part.variable)}}}</span>` : `<span>${escape(part.text)}</span>`)).join('');
      return `<p class="${classes}" style="text-align:${block.align}">${block.kind === 'item' ? '•&nbsp;' : ''}${parts}</p>`;
    }).join('');
    const faces = fonts.fontFaceCss([template.fontFamily], 'data');
    return page(faces + sansCss + paperCss(letterFonts.letterFontCss(template.fontFamily)), `<div class="paper">${body}</div>`);
  };
  const letterKeys = {};
  for (const template of starters.starterTemplates()) {
    letterKeys[template.name] = template.systemKey;
    await save(`letter-${template.systemKey}`, await capture(letterHtml(template), LETTER.width, LETTER.height, 2));
  }
  // "No template": TemplatePreview's outline of the letter the AI writes.
  const outline = page(sansCss + paperCss(letterFonts.letterFontCss('Times New Roman'))
    + '.center{text-align:center}.name{font-size:15px;font-weight:700}.muted{color:' + WEB.muted + '}'
    + `.stitch{margin-top:12px;border:1.5px dashed ${WEB.borderStrong};border-radius:${WEB.radiusTag};padding:8px 12px;`
    + `font-family:${SANS};font-size:12px;line-height:20px;color:${WEB.muted}}.mt4{margin-top:16px}.mt3{margin-top:12px}`,
  '<div class="paper"><p class="center name">Your name</p><p class="center muted">Phone | Email | LinkedIn</p>'
    + '<p class="mt4">Dear Hiring Manager,</p>'
    + '<p class="stitch">Three or four paragraphs AI writes from your resume for this job.</p>'
    + '<p class="mt3">Sincerely,</p><p>Your name</p></div>');
  await save('letter-none', await capture(outline, LETTER.width, LETTER.height, 2));
  // A person's own letter template (the panel has its name, never its words): the page with a letter's mark.
  await save('letter-yours', await capture(pictureOf(fileIcon, 'Your own letter template'), CARD.width, CARD.height, 2));

  const list = `/*
 * Generated by scripts/template-images.mjs from TailorIT ${commit}: do not edit by hand (run the script again).
 * The pictures of TailorIT's templates, drawn by TailorIT's own code and shipped as public/templates/<name>.webp; the
 * panel shows each as an image (ui/panel/TemplateThumb.tsx), and holds no drawing of a template of its own.
 */

/** Every picture's size in pixels (twice the largest the panel shows), a US Letter page's shape. */
export const TEMPLATE_PICTURE_SIZE = { width: ${PICTURE_WIDTH}, height: ${PICTURE_HEIGHT} } as const;

/** The most a picture's file may hold (the largest is ${Math.ceil(Math.max(...sizes) / 1024)} KiB): panel/templatePicture's answer and
 *  scripts/check-build.mjs hold each to it. */
export const TEMPLATE_PICTURE_MAX_BYTES = ${MAX_BYTES / 1024} * 1024;

/** TailorIT's resume templates with a picture, by id: public/templates/resume-<id>.webp. */
export const RESUME_TEMPLATE_PICTURES: readonly string[] = [
${lines(resumeIds.map(quote))}
];

/** TailorIT's system letter templates with a picture, by name (their ids are each server's own): the picture's key,
 *  public/templates/letter-<key>.webp. */
export const LETTER_TEMPLATE_PICTURES: Readonly<Record<string, string>> = {
${lines(Object.entries(letterKeys).map(([name, key]) => `${quote(name)}: ${quote(key)}`))}
};

/** Every picture, by file name without its .webp. */
export const TEMPLATE_PICTURES = [
${lines(written.map(quote))}
] as const;

export type TemplatePictureName = (typeof TEMPLATE_PICTURES)[number];
`;
  writeFileSync(LIST, list);
  console.log(paint('green', `✓ ${LIST} (${written.length} pictures, TailorIT ${commit})`));
} finally {
  await browser.close();
}
