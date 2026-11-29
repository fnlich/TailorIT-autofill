/*
 * The report's one stylesheet, as a TS string: the side panel adopts it into its document, and the in-page panel
 * (src/content/ui/panel.tsx) into its closed shadow root, so there is no CSS file and no web-accessible resource.
 * adoptStyles applies a sheet to the root it is given (a document or a shadow root), through adoptedStyleSheets where
 * the browser can construct one, else a <style> element. It works from that root alone and never assumes the global
 * document.
 *
 * Every class starts with "tia-". The tokens sit on .tia-report and .tia-page, so the extension's pages (which add
 * src/ui/page/styles.ts) share them, and a page's own styles cannot reach them inside a shadow root. Every colour is
 * src/shared/palette.ts's, TailorIT's own, light only (color-scheme: light). What both panels draw lives here: the
 * brand, the strips, notices, buttons, the feedback line, the progress (v3 Phase 3: its line, its bar, the field lists
 * and their rows). The teal fills (the progress bar, a filled row's tick); text that reads as the brand is its ink.
 *
 * The in-page panel's rules (src/content/ui/styles.ts) forbid transform, opacity below 1, filter and will-change on its
 * box and buttons, so a disabled button here is greyed by colour, never faded, and every animation is a descendant's.
 */
import { FILL_STATUSES } from '../../core/enums';
import { BRAND, FONT_STACK, NEUTRAL, SHADOWS, STATUS_COLOURS, TONES } from '../../shared/palette';

/** The status tokens, one pair per status. */
const STATUS_TOKENS = FILL_STATUSES.map((status) =>
  `  --tia-${status}: ${STATUS_COLOURS[status].fg};\n  --tia-${status}-bg: ${STATUS_COLOURS[status].bg};`).join('\n');

/** The tone tokens: --tia-tone-<name>-fg and -bg (and danger's -line). */
const TONE_TOKENS = Object.entries(TONES).map(([name, tone]) =>
  Object.entries(tone).map(([part, colour]) => `  --tia-tone-${name}-${part}: ${colour};`).join('\n')).join('\n');

/** Each status's own colour on what it marks: an unfolded row's edge (a row that needs the person), a chip, a tag. */
const STATUS_RULES = FILL_STATUSES.map((status) => [
  `.tia-row--card[data-status="${status}"] .tia-row__body { border-left-color: var(--tia-${status}); }`,
  `.tia-chip--${status}, .tia-tag--${status} { color: var(--tia-${status}); background: var(--tia-${status}-bg); }`,
].join('\n')).join('\n');

/** A strip's tint and dot, per tone. v3.9.2 (E-9): 'warning' too (the entry-refused and page-waits strips named it and
 *  drew the brand's teal). */
const STRIP_TONES = ([['brand', 'brand'], ['working', 'brand'], ['attention', 'warning'], ['warning', 'warning'],
  ['done', 'success'], ['neutral', 'neutral'], ['problem', 'danger']] as const).map(([strip, tone]) =>
  `.tia-strip[data-tone="${strip}"] { background: var(--tia-tone-${tone}-bg); }\n`
  + `.tia-strip[data-tone="${strip}"]::before { background: var(--tia-tone-${tone}-fg); }`).join('\n');

/** A notice's tint and icon, per tone. */
const NOTICE_TONES = (['warning', 'danger', 'info'] as const).map((tone) =>
  `.tia-notice[data-tone="${tone}"] { background: var(--tia-tone-${tone}-bg); }\n`
  + `.tia-notice[data-tone="${tone}"] .tia-notice__icon { color: var(--tia-tone-${tone}-fg); }`).join('\n');

export const REPORT_CSS = `
.tia-report, .tia-page {
  color-scheme: light;
  --tia-font: ${FONT_STACK};
  --tia-bg: ${NEUTRAL.surface};
  --tia-canvas: ${NEUTRAL.canvas};
  --tia-fg: ${NEUTRAL.fg};
  --tia-muted: ${NEUTRAL.muted};
  --tia-line: ${NEUTRAL.line};
  --tia-control: ${NEUTRAL.control};
  --tia-control-hover: ${NEUTRAL.controlHover};
  --tia-input: ${NEUTRAL.input};
  --tia-chip: ${NEUTRAL.chip};
  --tia-subtle: ${NEUTRAL.subtle};
  --tia-track: ${NEUTRAL.track};
  --tia-hover: ${NEUTRAL.hover};
  --tia-on-ink: ${NEUTRAL.surface};
  --tia-brand: ${BRAND.fill};
  --tia-brand-hover: ${BRAND.fillHover};
  --tia-brand-active: ${BRAND.fillActive};
  --tia-ink: ${BRAND.ink};
  --tia-ink-hover: ${BRAND.inkHover};
  --tia-brand-container: ${BRAND.container};
  --tia-brand-tint: ${BRAND.tint};
  --tia-brand-wash: ${BRAND.wash};
  --tia-ring-track: ${BRAND.ringTrack};
  --tia-focus: ${BRAND.ink};
${STATUS_TOKENS}
${TONE_TOKENS}
  --tia-r-control: 10px;
  --tia-r-row: 12px;
  --tia-r-card: 16px;
  --tia-r-panel: 20px;
  --tia-shadow-control: ${SHADOWS.control};
  --tia-shadow-card: ${SHADOWS.card};
  --tia-shadow-pop: ${SHADOWS.pop};
  color: var(--tia-fg);
  font: 400 14px/1.5 var(--tia-font);
  -webkit-font-smoothing: antialiased;
}
.tia-report *, .tia-report *::before, .tia-report *::after { box-sizing: border-box; }
.tia-report { display: flex; flex-direction: column; gap: 16px; }
.tia-visually-hidden {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden;
  clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap;
}
.tia-icon { display: block; flex: none; }
.tia-spin { animation: tia-spin 0.8s linear infinite; }
@keyframes tia-spin { to { transform: rotate(360deg); } }

.tia-brand { display: flex; align-items: center; gap: 10px; margin: 0; color: var(--tia-fg); }
.tia-mark { display: block; flex: none; }
.tia-brand__name { white-space: nowrap; }
.tia-wordmark { font-weight: 800; letter-spacing: -0.035em; }
.tia-wordmark__it { color: var(--tia-ink); }
.tia-brand__product { font-weight: 600; letter-spacing: -0.01em; }

.tia-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; margin: 0;
  padding: 0 12px; border: 1px solid var(--tia-control); border-radius: var(--tia-r-control); background: var(--tia-bg);
  color: var(--tia-fg); font: 600 13px/1.2 var(--tia-font); text-decoration: none; cursor: pointer;
  box-shadow: var(--tia-shadow-control);
}
.tia-button:hover { border-color: var(--tia-control-hover); background: var(--tia-hover); }
.tia-button:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 2px; }
.tia-button--primary { border-color: var(--tia-ink); background: var(--tia-ink); color: var(--tia-on-ink); box-shadow: none; }
.tia-button--primary:hover { border-color: var(--tia-ink-hover); background: var(--tia-ink-hover); }
.tia-button--quiet { min-height: 28px; padding: 0 8px; border-color: transparent; background: transparent; color: var(--tia-ink);
  box-shadow: none; }
.tia-button--quiet:hover { border-color: transparent; background: var(--tia-brand-wash); }
.tia-button:disabled, .tia-button:disabled:hover { border-color: var(--tia-track); background: var(--tia-track);
  color: var(--tia-muted); box-shadow: none; cursor: default; }
/* A quiet button that cannot act now (Continue with nothing paused) stays a word, never a grey box louder than the
   buttons that can. */
.tia-button--quiet:disabled, .tia-button--quiet:disabled:hover { border-color: transparent; background: transparent; }

.tia-strip {
  position: relative; display: block; margin: 0; padding: 9px 12px 9px 28px; border-radius: var(--tia-r-row);
  font: 600 13px/1.35 var(--tia-font); color: var(--tia-fg); background: var(--tia-tone-brand-bg); overflow-wrap: anywhere;
}
.tia-strip::before {
  content: ""; position: absolute; top: 14px; left: 12px; width: 8px; height: 8px; border-radius: 50%;
  background: var(--tia-ink);
}
${STRIP_TONES}
/* v3.9.2 (E-5, E-6; the owner: "with red color"): a strip whose words are the danger tone's red (#b42625 on #fbe5e5,
   5.4:1), its link too. */
.tia-strip.tia-strip--alert, .tia-strip.tia-strip--alert a { color: var(--tia-tone-danger-fg); }
.tia-strip[data-tone="working"]::before { animation: tia-pulse 1.4s ease-in-out infinite; }
.tia-strip a { color: inherit; text-decoration: underline; font-weight: 700; }
.tia-strip .tia-button { min-height: 28px; margin-left: 4px; vertical-align: middle; }
@keyframes tia-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgb(8 117 140 / 0.35); }
  50% { box-shadow: 0 0 0 4px rgb(8 117 140 / 0); }
}

.tia-feedback {
  margin: 0; padding: 8px 12px; border-radius: var(--tia-r-control); background: var(--tia-subtle); color: var(--tia-fg);
  font: 400 13px/1.45 var(--tia-font);
}

.tia-notices { display: grid; gap: 8px; margin: 0; }
.tia-notice {
  display: flex; align-items: flex-start; gap: 10px; margin: 0; padding: 12px 14px; border-radius: var(--tia-r-row);
  color: var(--tia-fg); font: 400 13px/1.45 var(--tia-font);
}
.tia-notice[data-tone="danger"] { box-shadow: inset 0 0 0 1px var(--tia-tone-danger-line); }
${NOTICE_TONES}
.tia-notice__icon { margin-top: -1px; }
.tia-notice__body { flex: 1 1 auto; min-width: 0; }
.tia-notice__text { margin: 0; }
.tia-notice__text + .tia-notice__text { margin-top: 4px; font-weight: 600; }
.tia-notice__source { margin: 4px 0 0; font-size: 12px; color: var(--tia-muted); }
.tia-notice__actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; }
.tia-empty { margin: 0; color: var(--tia-muted); }
/* v3 Phase 4: the dock's "Continue to the next page" and "Submit application" (StepDock.tsx), as Jobright's docked
   button, in TailorIT's brand fill; its question when required fields are still empty. */
/* The review: the dock stays in view at the bottom of the panel (Jobright's docked button), over the lists. */
.tia-dock { position: sticky; bottom: 0; z-index: 1; display: grid; gap: 8px; padding: 8px 0;
  background: var(--tia-bg); }
.tia-dock__button {
  display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 44px; margin: 0;
  padding: 0 16px; border: 0; border-radius: var(--tia-r-row); background: var(--tia-brand); color: var(--tia-on-ink);
  font: 800 17px/1.2 var(--tia-font); cursor: pointer;
}
.tia-dock__button:hover { background: var(--tia-brand-hover); }
.tia-dock__button:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 2px; }
.tia-dock__button:disabled { opacity: 0.6; cursor: default; }
.tia-dock__hold { display: block; }
.tia-dock__button:disabled:hover { background: var(--tia-brand); }
.tia-dock__button--done, .tia-dock__button--done:disabled { opacity: 1; background: var(--tia-tone-success-bg);
  color: var(--tia-tone-success-fg); }
.tia-dock__button--done:disabled:hover { background: var(--tia-tone-success-bg); }
.tia-dock__confirm { display: grid; gap: 8px; padding: 12px; border-radius: var(--tia-r-row);
  background: var(--tia-tone-warning-bg); color: var(--tia-fg); }
.tia-dock__question { margin: 0; font-weight: 600; }
.tia-dock__actions { display: flex; flex-wrap: wrap; gap: 8px; }
.tia-dock__said { margin: 0; font-size: 13px; color: var(--tia-muted); }

.tia-progress-block { display: grid; gap: 10px; }
.tia-progress-line { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 30px; }
.tia-progress-line__toggle {
  display: inline-flex; flex: 1 1 auto; align-items: center; gap: 8px; min-width: 0; margin: 0 -6px; padding: 4px 6px;
  border: 0; border-radius: 8px; background: transparent; color: var(--tia-fg); font: 700 14px/1.35 var(--tia-font);
  text-align: left; cursor: pointer;
}
.tia-progress-line__toggle:hover { background: var(--tia-hover); }
.tia-progress-line__toggle:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 0; }
.tia-progress-line__static, .tia-progress-line__static:hover { cursor: default; background: transparent; }
.tia-progress-line__title { display: inline-flex; align-items: baseline; min-width: 0; overflow-wrap: anywhere; }
.tia-progress-line__rule { flex: none; align-self: center; width: 1px; height: 14px; background: var(--tia-control); }
.tia-progress-line__percent { flex: none; font-weight: 800; color: var(--tia-ink); font-variant-numeric: tabular-nums; }
.tia-progress-line__chevron { margin-left: auto; color: var(--tia-fg); }
.tia-dots { display: inline-flex; align-items: center; gap: 2px; margin-left: 4px; align-self: center; }
.tia-dots span { display: block; width: 3px; height: 3px; border-radius: 50%; background: currentColor;
  animation: tia-dot 1.2s ease-in-out infinite; }
.tia-dots span:nth-child(2) { animation-delay: 0.2s; }
.tia-dots span:nth-child(3) { animation-delay: 0.4s; }
@keyframes tia-dot { 0%, 80%, 100% { background: var(--tia-control); } 40% { background: var(--tia-fg); } }
.tia-linkbutton {
  flex: none; margin: 0; padding: 2px 4px; border: 0; border-radius: 6px; background: transparent; color: var(--tia-ink);
  font: 600 13px/1.4 var(--tia-font); text-decoration: underline; text-underline-offset: 2px; cursor: pointer;
}
.tia-linkbutton:hover { color: var(--tia-ink-hover); background: var(--tia-brand-wash); }
.tia-linkbutton:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 1px; }
.tia-linkbutton:disabled, .tia-linkbutton:disabled:hover { color: var(--tia-muted); background: transparent; cursor: default; }
.tia-progress { position: relative; height: 8px; border-radius: 999px; background: var(--tia-track); overflow: hidden; }
.tia-progress__fill { height: 100%; min-width: 0; border-radius: 999px; background: var(--tia-brand); }
.tia-progress[data-indeterminate] .tia-progress__fill { width: 36%; animation: tia-slide 1.3s ease-in-out infinite; }
@keyframes tia-slide { from { margin-left: -36%; } to { margin-left: 100%; } }
.tia-scanning { display: grid; justify-items: center; gap: 2px; padding: 18px 8px 6px; text-align: center; }
.tia-scanning__icon { color: var(--tia-ink); }
.tia-scanning__title { margin: 8px 0 0; font: 700 15px/1.3 var(--tia-font); }
.tia-scanning__help { margin: 0; font-size: 13px; color: var(--tia-muted); }
.tia-progress-notes { display: grid; gap: 6px; padding-top: 10px; border-top: 1px solid var(--tia-line); }
.tia-progress-notes__needs, .tia-allclear {
  display: flex; align-items: center; gap: 6px; margin: 0; font-size: 13px; font-weight: 600;
}
.tia-progress-notes__needs { color: var(--tia-tone-warning-fg); }
.tia-allclear { color: var(--tia-tone-success-fg); }
.tia-progress-notes__needs .tia-icon, .tia-allclear .tia-icon { flex: none; }
.tia-progress-notes__ai { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 13px; color: var(--tia-ink); }
.tia-progress-notes__ai .tia-icon { flex: none; }
.tia-tag {
  display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; background: var(--tia-chip);
  color: var(--tia-fg); font: 600 12px/1.4 var(--tia-font); font-variant-numeric: tabular-nums;
}

.tia-frames { display: grid; gap: 6px; }
.tia-frame { display: grid; gap: 6px; }
.tia-frame__head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; margin: 0; font-size: 13px; }
.tia-frame__name { font-weight: 700; color: var(--tia-fg); }
.tia-frame__status { font-weight: 600; color: var(--tia-muted); }
.tia-frame__note { margin: 0; padding: 8px 12px; border-radius: var(--tia-r-control); background: var(--tia-subtle); font-size: 13px; }
.tia-frame__note--pause { background: var(--tia-tone-warning-bg); }
.tia-frame__note--dry-run { background: var(--tia-brand-tint); }

.tia-lists { display: grid; gap: 12px; }
.tia-group { display: grid; gap: 2px; }
.tia-group + .tia-group { padding-top: 12px; border-top: 1px solid var(--tia-line); }
.tia-group__name { margin: 0 0 2px; font: 700 13px/1.4 var(--tia-font); color: var(--tia-fg); }
.tia-rows { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
.tia-rows--sections { padding-bottom: 10px; border-bottom: 1px solid var(--tia-line); }

.tia-row { margin: 0 -6px; padding: 0 6px; border-radius: var(--tia-r-control); }
.tia-row[data-current] { background: var(--tia-brand-wash); }
.tia-row__line { display: flex; align-items: flex-start; gap: 8px; padding: 5px 0; }
.tia-row__state { display: inline-flex; flex: none; padding-top: 1px; }
/* v4 ui (Jobright's list, D1): a filled field's white tick on a disc of TailorIT's teal (a fill, never a text colour),
   an empty grey ring for one not filled (the input border's grey: 3.45:1 on white, a graphic's 3:1 and more). */
.tia-row__state--filled { color: var(--tia-ink); }
.tia-row__state--filled circle { fill: var(--tia-brand); }
.tia-row__state--working { color: var(--tia-ink); }
.tia-row__state--empty { color: var(--tia-input); }
.tia-progress-details { margin: 0; font: 400 12px/1.4 var(--tia-font); color: var(--tia-muted); }
.tia-progress-details__summary { cursor: pointer; font-weight: 600; }
.tia-progress-details__summary:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 2px; }
.tia-progress-details__line { margin: 4px 0 0; }
.tia-row__go {
  display: flex; flex: 1 1 auto; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; min-width: 0; margin: 0; padding: 0;
  border: 0; border-radius: 4px; background: transparent; color: var(--tia-fg); font: 400 14px/1.45 var(--tia-font);
  text-align: left; cursor: pointer;
}
.tia-row__go:hover .tia-row__label { text-decoration: underline; text-underline-offset: 2px; }
.tia-row__go:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 2px; }
.tia-row__go--static { cursor: default; }
.tia-row__go--static:hover .tia-row__label { text-decoration: none; }
.tia-row__label { overflow-wrap: anywhere; }
.tia-row--card .tia-row__label { font-weight: 600; }
.tia-row__toggle {
  display: inline-flex; flex: none; align-items: center; justify-content: center; width: 24px; height: 24px; margin: -1px 0 0;
  padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--tia-muted); cursor: pointer;
}
.tia-row__toggle:hover { background: var(--tia-track); color: var(--tia-fg); }
.tia-row__toggle:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 0; }
.tia-row__skip { margin-top: -1px; }
${STATUS_RULES}
.tia-row__draft {
  display: inline-flex; align-items: center; gap: 4px; padding: 0 8px; border-radius: 999px;
  background: var(--tia-brand-container); color: var(--tia-ink); font: 700 11px/1.6 var(--tia-font); white-space: nowrap;
}
.tia-row__draft .tia-icon { display: inline-block; }
.tia-row__ai {
  display: inline-flex; align-items: center; gap: 3px; padding: 0 7px; border-radius: 999px;
  background: var(--tia-brand-container); color: var(--tia-ink); font: 700 11px/1.6 var(--tia-font); white-space: nowrap;
}
.tia-row__ai--guess { background: var(--tia-tone-warning-bg); color: var(--tia-tone-warning-fg); }
.tia-chip {
  display: inline-block; padding: 0 8px; border-radius: 999px; font: 600 12px/1.6 var(--tia-font); white-space: nowrap;
}
.tia-row__body {
  display: grid; gap: 8px; margin: 0 0 8px 26px; padding: 10px 12px; border-left: 3px solid var(--tia-control);
  border-radius: var(--tia-r-control); background: var(--tia-subtle);
}
.tia-row[data-draft="true"] .tia-row__body { border-left-style: dashed; border-left-color: var(--tia-ink); }
.tia-row__reason { margin: 0; font-size: 13px; }
.tia-row__facts { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; font-size: 12px; color: var(--tia-muted); }
.tia-row__fact { display: flex; gap: 4px; padding: 1px 8px; border-radius: 8px; background: var(--tia-bg); }
.tia-row__fact dt { font-weight: 600; }
.tia-row__fact dd { margin: 0; }
.tia-row__actions { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 0 -8px; }
.tia-row__actions .tia-button--primary { margin-left: 8px; }
.tia-row--section .tia-row__go { font-weight: 600; }
.tia-suggestions { padding: 8px 10px; border-radius: var(--tia-r-control); background: var(--tia-subtle); font-size: 13px; }
.tia-suggestions__heading { margin: 0; font-weight: 600; }
.tia-suggestions__list { margin: 4px 0 0; padding-left: 20px; }
.tia-suggestions__score { color: var(--tia-muted); }

/* v4 ui: the résumé and cover-letter rows' Preview and Show, on the row's right, and the preview unfolded under it. */
.tia-row__files { display: inline-flex; flex: none; align-items: center; gap: 2px; margin: -1px 0 0; }
.tia-row__file {
  display: inline-flex; align-items: center; gap: 4px; min-height: 26px; margin: 0; padding: 0 8px; border: 0;
  border-radius: 999px; background: transparent; color: var(--tia-ink); font: 600 12px/1.2 var(--tia-font); cursor: pointer;
}
.tia-row__file:hover, .tia-row__file[aria-expanded="true"] { background: var(--tia-brand-wash); }
.tia-row__file:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 1px; }
.tia-row__preview { margin: 2px 0 8px 26px; }

/* v5 p1-panel: the progress sheet (PLAN decision 4; Report's sheet layout): the header stays at the sheet's top and is
   the strip a folded sheet shows; the rest scrolls inside the sheet. */
.tia-report--sheet { flex: 1 1 auto; min-height: 0; gap: 0; }
.tia-progress-block--sheet { display: flex; flex: 1 1 auto; flex-direction: column; min-height: 0; gap: 0; }
.tia-progress-block--sheet > .tia-progress-line { flex: none; min-height: 32px; }
.tia-progress-block--sheet .tia-progress-line__toggle { font-size: 15px; }
.tia-sheet__body {
  display: grid; flex: 1 1 auto; align-content: start; gap: 12px; min-height: 0; margin: 0 -16px; padding: 10px 16px 16px;
  overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
}
/* The account step (Jobright's "Signing in" row) and the sections of entries, above Required and Optional. */
.tia-rows--steps { padding-bottom: 10px; border-bottom: 1px solid var(--tia-line); }
.tia-row--step .tia-row__label { font-weight: 600; }
.tia-entries { display: grid; gap: 4px; padding-bottom: 10px; border-bottom: 1px solid var(--tia-line); }
.tia-entries__head { display: flex; align-items: center; gap: 8px; min-height: 30px; }
.tia-entries__name { flex: 1 1 auto; min-width: 0; font: 700 14px/1.35 var(--tia-font); overflow-wrap: anywhere; }
.tia-entries__toggle {
  display: inline-flex; flex: none; align-items: center; gap: 4px; min-height: 26px; margin: 0; padding: 0 6px 0 8px;
  border: 0; border-radius: 999px; background: transparent; color: var(--tia-fg); font: 600 12px/1.2 var(--tia-font);
  cursor: pointer;
}
.tia-entries__toggle:hover { background: var(--tia-hover); }
.tia-entries__toggle:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 1px; }
.tia-entries__count {
  display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; background: var(--tia-chip);
  color: var(--tia-fg); font: 600 12px/1.5 var(--tia-font); font-variant-numeric: tabular-nums; white-space: nowrap;
}
.tia-entries__list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.tia-entry { display: grid; gap: 0; margin: 0 0 0 10px; padding: 6px 8px 4px 10px; border-left: 2px solid var(--tia-line);
  border-radius: 0 var(--tia-r-control) var(--tia-r-control) 0; background: var(--tia-subtle); }
.tia-entry__head { display: flex; align-items: center; gap: 8px; min-height: 28px; }
.tia-entry__name { flex: 1 1 auto; min-width: 0; font: 600 13px/1.35 var(--tia-font); overflow-wrap: anywhere; }
.tia-entry__go {
  flex: none; min-height: 26px; margin: 0; padding: 0 10px; border: 1px solid var(--tia-control); border-radius: 999px;
  background: var(--tia-bg); color: var(--tia-ink); font: 600 12px/1.2 var(--tia-font); cursor: pointer;
}
.tia-entry__go:hover { background: var(--tia-brand-wash); }
.tia-entry__go:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 1px; }
.tia-entry__note { flex: none; color: var(--tia-muted); font: 600 12px/1.4 var(--tia-font); }
.tia-entry__rows .tia-row__go { font-size: 13px; }
.tia-row--section .tia-entries__count { margin-left: auto; }
/* The Phase 1 review (F4): Continue on the header while the run waits for the person's word. */
.tia-progress-line__continue {
  flex: none; min-height: 30px; margin: 0; padding: 0 14px; border: 0; border-radius: 999px; background: var(--tia-ink);
  color: var(--tia-on-ink); font: 700 13px/1.2 var(--tia-font); cursor: pointer;
}
.tia-progress-line__continue:hover { background: var(--tia-ink-hover); }
.tia-progress-line__continue:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 2px; }
.tia-progress-line__continue:disabled, .tia-progress-line__continue:disabled:hover { background: var(--tia-track);
  color: var(--tia-muted); cursor: default; }
/* end v5 p1-panel */

@media (prefers-reduced-motion: reduce) {
  .tia-strip[data-tone="working"]::before, .tia-spin, .tia-dots span { animation: none; }
  .tia-progress[data-indeterminate] .tia-progress__fill { width: 100%; margin-left: 0; animation: none; }
}
@media (forced-colors: active) {
  .tia-button { border: 1px solid ButtonText; }
  .tia-progress__fill { background: Highlight; }
}
`;

const DOCUMENT_NODE = 9;
const DOCUMENT_FRAGMENT_NODE = 11;

/** The sheets already applied to each root, so mounting twice applies nothing twice. */
const applied = new WeakMap<object, Set<string>>();

/**
 * Applies `css` once to `root`: a document, or a shadow root (anything else, such as a node not yet attached, is left
 * alone). It prefers a constructed sheet in adoptedStyleSheets, and falls back to a <style> element where the browser
 * cannot construct one.
 */
export function adoptStyles(root: Node, css: string): void {
  const isDocument = root.nodeType === DOCUMENT_NODE;
  if (!isDocument && !(root.nodeType === DOCUMENT_FRAGMENT_NODE && 'host' in root)) return;
  const done = applied.get(root) ?? new Set<string>();
  if (done.has(css)) return;
  const target = root as Document | ShadowRoot;
  const doc = isDocument ? (root as Document) : root.ownerDocument;
  if (!doc) return;
  try {
    const Sheet = doc.defaultView?.CSSStyleSheet;
    if (!Sheet) throw new Error('no-constructable-stylesheets');
    const sheet = new Sheet();
    sheet.replaceSync(css);
    target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
  } catch {
    const style = doc.createElement('style');
    style.textContent = css;
    if (isDocument) (doc.head ?? doc.documentElement).append(style);
    else target.append(style);
  }
  done.add(css);
  applied.set(root, done);
}

/** Applies the report's stylesheet to the root the report is mounted in. */
export function adoptReportStyles(root: Node): void {
  adoptStyles(root, REPORT_CSS);
}
