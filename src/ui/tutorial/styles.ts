/*
 * The practice page's layout (2026-12-07, docs/SPEC-AMENDMENTS.md §32), on top of the pages' stylesheets
 * (adoptPageStyles) and the panel's own (adopted by its components). Two looks side by side:
 * - TailorIT's parts (the bar, the banner, the panel, the tour, the tips) carry `.tia-page`, so they have the report's
 *   tokens and Inter; `.tia-page`'s full height is taken back from each, and the panel column is the sidebar's, 384 px,
 *   under the bar (its view's height set as SIDEBAR_VIEWS_CSS sets it). From PUSH_PX wide the open panel pushes the
 *   page left, as the sidebar does; narrower, it lies over it.
 * - The made-up employer's column is a plain job site: the generic system font and the palette's neutral greys.
 * Every colour comes from src/shared/palette.ts.
 */
import { BRAND, GENERIC_FONT, NEUTRAL, TONES } from '../../shared/palette';
import { SIDEBAR_WIDTH_PX } from '../../shared/sidebar';

/** The bar's height: the panel column starts under it. */
export const BAR_PX = 56;
/** From this width the open panel pushes the page; narrower, it lies over it. */
export const PUSH_PX = 900;

export const TUTORIAL_CSS = `
.tia-tutorial { min-height: 100vh; background: ${NEUTRAL.subtle}; }
.tia-tutorial .tia-page.tia-tutorial__bar, .tia-tutorial .tia-page.tia-tutorial__banner,
.tia-tutorial .tia-page.tia-tutorial__tiplayer, .tia-tutorial .tia-page.tia-tour { min-height: 0; }

.tia-tutorial__bar {
  position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 12px; height: ${BAR_PX}px;
  padding: 0 20px; background: var(--tia-bg); border-bottom: 1px solid var(--tia-line); font-family: var(--tia-font);
}
.tia-tutorial__brand { display: inline-flex; align-items: center; gap: 8px; font: 600 18px/1.15 var(--tia-font); }
.tia-tutorial__badge {
  padding: 3px 9px; border-radius: 999px; background: var(--tia-tone-brand-bg, ${BRAND.tint}); color: var(--tia-ink);
  font: 700 12px/1.3 var(--tia-font); letter-spacing: 0.02em; text-transform: uppercase;
}
.tia-tutorial__restart { margin-left: auto; }
.tia-tutorial__banner { padding: 10px 20px; background: var(--tia-bg); border-bottom: 1px solid var(--tia-line); font-family: var(--tia-font); }
.tia-tutorial__banner .tia-strip { max-width: 760px; margin: 0 auto; }

.tia-tutorial__site { padding: 28px 24px 72px; font: 15px/1.55 ${GENERIC_FONT}; color: ${NEUTRAL.fg}; }
@media (min-width: ${PUSH_PX}px) {
  .tia-tutorial[data-panel-open] .tia-tutorial__site,
  .tia-tutorial[data-panel-open] .tia-tutorial__banner { margin-right: ${SIDEBAR_WIDTH_PX}px; }
}
.tia-tutorial__posting {
  max-width: 720px; margin: 0 auto; padding: 32px 36px 36px; border: 1px solid ${NEUTRAL.line}; border-radius: 8px;
  background: ${NEUTRAL.surface};
}
.tia-tutorial__employer { display: flex; align-items: center; gap: 16px; padding-bottom: 20px; border-bottom: 1px solid ${NEUTRAL.line}; }
.tia-tutorial__initials {
  display: grid; flex: none; place-items: center; width: 52px; height: 52px; border-radius: 10px;
  background: ${NEUTRAL.fg}; color: ${NEUTRAL.surface}; font: 700 18px/1 ${GENERIC_FONT};
}
.tia-tutorial__company { margin: 0; color: ${NEUTRAL.muted}; font-size: 14px; }
.tia-tutorial__title { margin: 2px 0; font: 700 26px/1.2 ${GENERIC_FONT}; }
.tia-tutorial__meta { margin: 0; color: ${NEUTRAL.muted}; font-size: 14px; }
.tia-tutorial__about h2, .tia-tutorial__formhead h2, .tia-tutorial__thanks h2 { margin: 24px 0 8px; font: 700 19px/1.3 ${GENERIC_FONT}; }
.tia-tutorial__about p { margin: 0 0 10px; }
.tia-tutorial__about ul { margin: 0; padding-left: 22px; }
.tia-tutorial__form { margin-top: 24px; padding-top: 4px; border-top: 1px solid ${NEUTRAL.line}; }
.tia-tutorial__formhead { margin-bottom: 18px; }
.tia-tutorial__progress { margin: 0; font-weight: 600; color: ${NEUTRAL.muted}; font-size: 14px; }
.tia-tutorial__legend { margin: 4px 0 0; color: ${NEUTRAL.muted}; font-size: 13px; }
.tia-tutorial__fields { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 20px; }
.tia-tutorial__field { display: grid; gap: 6px; grid-column: 1 / -1; min-width: 0; }
.tia-tutorial__field[data-field="first"], .tia-tutorial__field[data-field="last"] { grid-column: auto; }
.tia-tutorial__label { font-weight: 600; font-size: 14px; }
.tia-tutorial__star { color: ${TONES.danger.fg}; }
.tia-tutorial__field input, .tia-tutorial__field textarea, .tia-tutorial__field select {
  box-sizing: border-box; width: 100%; margin: 0; padding: 9px 11px; border: 1px solid ${NEUTRAL.input}; border-radius: 6px;
  background: ${NEUTRAL.surface}; color: ${NEUTRAL.fg}; font: 15px/1.45 ${GENERIC_FONT};
}
.tia-tutorial__field textarea { resize: vertical; min-height: 140px; }
.tia-tutorial__field input:focus-visible, .tia-tutorial__field textarea:focus-visible,
.tia-tutorial__field select:focus-visible, .tia-tutorial__attach:focus-visible, .tia-tutorial__sitebutton:focus-visible {
  outline: 2px solid ${NEUTRAL.fg}; outline-offset: 2px;
}
.tia-tutorial__file {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px;
  border: 1px dashed ${NEUTRAL.input}; border-radius: 6px; background: ${NEUTRAL.subtle};
}
.tia-tutorial__file[data-attached] { border-style: solid; background: ${NEUTRAL.surface}; }
.tia-tutorial__chip { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: ${NEUTRAL.muted}; font-size: 14px; }
.tia-tutorial__file[data-attached] .tia-tutorial__chip { color: ${NEUTRAL.fg}; font-weight: 600; }
.tia-tutorial__attach {
  flex: none; padding: 6px 14px; border: 1px solid ${NEUTRAL.input}; border-radius: 6px; background: ${NEUTRAL.surface};
  color: ${NEUTRAL.fg}; font: 600 14px/1.3 ${GENERIC_FONT}; cursor: pointer;
}
.tia-tutorial__error { margin: 16px 0 0; color: ${TONES.danger.fg}; font-weight: 600; font-size: 14px; }
.tia-tutorial__formfoot { display: flex; justify-content: flex-end; margin-top: 24px; }
.tia-tutorial__sitebutton {
  padding: 11px 22px; border: 0; border-radius: 6px; background: ${NEUTRAL.fg}; color: ${NEUTRAL.surface};
  font: 600 15px/1.2 ${GENERIC_FONT}; cursor: pointer;
}
.tia-tutorial__thanks { padding: 8px 0 0; }
.tia-tutorial__thanks p { margin: 0; color: ${NEUTRAL.muted}; }

.tia-tutorial__panel {
  position: fixed; top: ${BAR_PX}px; right: 0; bottom: 0; z-index: 15; width: ${SIDEBAR_WIDTH_PX}px; max-width: 100vw;
  --tia-panel-height: calc(100vh - ${BAR_PX}px);
  background: ${NEUTRAL.surface}; box-shadow: -12px 0 32px -20px rgb(0 0 0 / 0.28); border-left: 1px solid ${NEUTRAL.line};
}
.tia-tutorial__panel .tia-page { min-height: 100%; background: var(--tia-bg); }
.tia-tutorial__panel .tia-panel { max-width: none; margin: 0; }
.tia-tutorial__cards { display: grid; gap: 12px; }
.tia-tutorial__sample { margin: -6px 2px 0; color: var(--tia-muted); font: 500 12px/1.4 var(--tia-font); text-align: right; }

.tia-tutorial__done { display: grid; gap: 16px; padding-bottom: 8px; }
.tia-tutorial__applied { display: grid; justify-items: center; gap: 6px; padding: 18px 12px 4px; text-align: center; }
.tia-tutorial__applied h2 { margin: 0; font: 700 20px/1.25 var(--tia-font); }
.tia-tutorial__applied p { margin: 0; color: var(--tia-muted); font-size: 14px; }
.tia-tutorial__applied-icon {
  box-sizing: content-box; padding: 9px; border-radius: 999px; background: var(--tia-tone-success-bg); color: var(--tia-tone-success-fg);
}
.tia-tutorial__meter { display: grid; gap: 6px; }
.tia-tutorial__meter-label { margin: 0; font: 600 14px/1.3 var(--tia-font); }
.tia-tutorial__meter-track { height: 8px; overflow: hidden; border-radius: 999px; background: var(--tia-track); }
.tia-tutorial__meter-track > span { display: block; height: 100%; border-radius: inherit; background: var(--tia-brand); }
.tia-tutorial__done .tia-setup__tutorial { display: none; }
.tia-tutorial__pin { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border-radius: var(--tia-r-row); background: var(--tia-subtle); }
.tia-tutorial__pin h3 { margin: 0 0 2px; font: 600 14px/1.3 var(--tia-font); }
.tia-tutorial__pin p { margin: 0; color: var(--tia-muted); font-size: 13px; line-height: 1.45; }
.tia-tutorial__notes { display: grid; gap: 6px; margin: 0; padding-left: 18px; color: var(--tia-muted); font-size: 13px; line-height: 1.45; }
.tia-tutorial__notice { font-size: 13px; }
.tia-tutorial__notice summary { cursor: pointer; font-weight: 600; }
.tia-tutorial__again { justify-self: center; }

.tia-tutorial__tiplayer { position: fixed; inset: 0; z-index: 40; pointer-events: none; background: transparent; }
.tia-tutorial__tip {
  position: fixed; box-sizing: border-box; width: max-content; max-width: min(280px, calc(100vw - 16px)); margin: 0;
  padding: 9px 12px; border-radius: 8px; background: var(--tia-fg); color: var(--tia-on-ink); pointer-events: auto;
  font: 500 13px/1.45 var(--tia-font); box-shadow: var(--tia-shadow-pop);
}
.tia-tutorial__tip[hidden] { display: none; }
.tia-tutorial__tip[data-place="above"] { transform: translateY(-100%); }

.tia-tour { position: fixed; inset: 0; z-index: 30; pointer-events: none; background: transparent; }
.tia-tour__scrim { position: fixed; inset: 0; background: rgb(0 0 0 / 0.4); }
.tia-tour__ring {
  position: fixed; border-radius: 12px; outline: 2px solid var(--tia-brand); box-shadow: 0 0 0 9999px rgb(0 0 0 / 0.4);
  pointer-events: none; transition: left 0.2s ease, top 0.2s ease, width 0.2s ease, height 0.2s ease;
}
.tia-tour__mark {
  position: fixed; box-sizing: border-box; width: 340px; max-width: calc(100vw - 24px); padding: 14px 16px 16px;
  border-radius: var(--tia-r-card); background: var(--tia-bg); color: var(--tia-fg); pointer-events: auto;
  font: 14px/1.5 var(--tia-font); box-shadow: var(--tia-shadow-pop);
}
.tia-tour__mark--centred, .tia-tour__mark--welcome { top: 50%; left: 50%; transform: translate(-50%, -50%); }
.tia-tour__mark--welcome { width: 420px; padding: 22px 24px 20px; }
.tia-tour__mark--docked { top: auto; right: 12px; bottom: 12px; left: 12px; width: auto; max-width: none; }
.tia-tour__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.tia-tour__counter { color: var(--tia-muted); font: 600 12px/1.3 var(--tia-font); }
.tia-tour__close { width: 28px; height: 28px; font-size: 18px; line-height: 1; }
.tia-tour__title { margin: 0 0 6px; font: 700 17px/1.3 var(--tia-font); }
.tia-tour__mark--welcome .tia-tour__title { font-size: 21px; }
.tia-tour__body { margin: 0; }
.tia-tour__hint { margin: 8px 0 0; color: var(--tia-ink); font-weight: 600; font-size: 13px; }
.tia-tour__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
@media (prefers-reduced-motion: reduce) { .tia-tour__ring { transition: none; } }
`;
