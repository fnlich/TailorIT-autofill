/*
 * The side panel's "Your autofill information" editor (v3 Phase 3b, Profile.tsx): its layout, adopted with the pages'
 * stylesheet (ui/page/styles.ts adoptPageStyles). Every colour comes from the report's tokens (src/shared/palette.ts).
 * A column of white cards on the panel's canvas, one per section; short fields two to a row where the panel is wide
 * enough, one to a row where it is not.
 */
export const PROFILE_CSS = `
.tia-profile { display: grid; gap: 12px; }
.tia-profile__head { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 4px; }
.tia-profile__head .tia-profile__back { grid-column: 1 / -1; }
.tia-profile__head .tia-helptip { justify-self: start; }
.tia-profile__back { justify-self: start; gap: 2px; padding-left: 2px; }
.tia-profile__back-icon { transform: rotate(180deg); }
.tia-profile__title { margin: 0; font: 600 18px/1.25 var(--tia-font); color: var(--tia-fg); }
.tia-profile__form { display: grid; gap: 12px; }
.tia-profile__all { display: grid; gap: 12px; min-width: 0; margin: 0; padding: 0; border: 0; }
.tia-profile__section {
  display: grid; gap: 10px; padding: 14px 16px 16px; border-radius: var(--tia-r-card); background: var(--tia-bg);
  box-shadow: var(--tia-shadow-card);
}
.tia-profile__heading { margin: 0; font: 600 15px/1.3 var(--tia-font); color: var(--tia-fg); }
.tia-profile__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
.tia-profile__field { display: grid; gap: 4px; min-width: 0; }
.tia-profile__label { font: 600 13px/1.35 var(--tia-font); color: var(--tia-fg); }
.tia-profile__input {
  width: 100%; min-height: 36px; padding: 6px 10px; border: 1px solid var(--tia-input);
  border-radius: var(--tia-r-control); font: inherit; color: var(--tia-fg); background: var(--tia-bg);
}
.tia-profile__input--area { min-height: 72px; resize: vertical; }
.tia-profile__input--short { max-width: 9em; }
.tia-profile__input:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 1px; }
.tia-profile__input:disabled { background: var(--tia-track); color: var(--tia-muted); }
.tia-profile__field[data-invalid] .tia-profile__input { border-color: var(--tia-tone-danger-fg); }
.tia-profile__error { margin: 0; font-size: 13px; color: var(--tia-tone-danger-fg); }
.tia-profile__entry {
  display: grid; gap: 10px; min-width: 0; margin: 0; padding: 10px 12px 12px; border: 1px solid var(--tia-line);
  border-radius: var(--tia-r-row);
}
.tia-profile__legend {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; padding: 0 4px;
  font: 600 13px/1.35 var(--tia-font);
}
.tia-profile__checks { display: grid; gap: 6px; min-width: 0; margin: 0; padding: 0; border: 0; }
.tia-profile__check { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; }
.tia-profile__check input { width: 16px; height: 16px; margin: 0; accent-color: var(--tia-ink); }
.tia-profile__flagged {
  display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 8px 12px; border-radius: var(--tia-r-control);
  background: var(--tia-tone-warning-bg); font-size: 13px;
}
.tia-profile__flagged .tia-icon { margin-top: 2px; color: var(--tia-tone-warning-fg); }
.tia-profile__problems {
  margin: 0; padding: 10px 14px; border-radius: var(--tia-r-row); background: var(--tia-tone-danger-bg);
  font-size: 13px;
}
.tia-profile__problems-title { margin: 0 0 4px; font-weight: 600; }
.tia-profile__problems ul { margin: 0; padding-left: 18px; }
.tia-profile__conflict {
  display: grid; gap: 6px; justify-items: start; padding: 10px 14px; border-radius: var(--tia-r-row);
  background: var(--tia-tone-warning-bg);
}
.tia-profile__conflict-title { display: flex; align-items: center; gap: 2px; margin: 0; font-weight: 600; }
.tia-profile__conflict .tia-help { color: var(--tia-fg); }
/* The review of v3 Phase 3b: what Load the latest kept of the person's edits. */
.tia-profile__merged {
  display: grid; gap: 4px; padding: 10px 14px; border-radius: var(--tia-r-row); background: var(--tia-track);
  font-size: 13px;
}
.tia-profile__merged p { margin: 0; }
.tia-profile__failed { display: grid; gap: 8px; justify-items: start; }
.tia-profile__actions { display: flex; justify-content: flex-end; }
.tia-profile__actions .tia-button { min-height: 40px; padding: 0 20px; }
.tia-profile__foot { margin: 0; font-size: 13px; }
/* 2026-12-06 (the owner: "Autofill information dialog ... Category: Personal, Work Experience&Education, ..."): the
   editor as a dialog, centred over the page (ModalLayer.tsx; Jobright's is about 1056 px wide). Its head (title, "?",
   ✕), its categories as tabs, the chosen category's panel scrolling by itself, and its foot (what the save said,
   Update, Open in TailorIT). Where the dialog is wide the tabs are a column beside the panel; where it is narrow (Chrome's
   side panel, a small window) a row above it that scrolls. */
.tia-modal.tia-infomodal { padding: 8px; }
.tia-info {
  position: relative; z-index: 1; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 0;
  width: min(1056px, 100%); height: min(760px, 100%); max-height: 100%; overflow: hidden; border-radius: var(--tia-r-card);
  background: var(--tia-canvas); box-shadow: var(--tia-shadow-pop); container-type: inline-size;
}
.tia-info:focus { outline: none; }
.tia-info__head {
  display: flex; align-items: center; gap: 4px; padding: 12px 12px 10px 16px; background: var(--tia-bg);
  border-bottom: 1px solid var(--tia-line);
}
.tia-info__head .tia-profile__title { font-size: 16px; }
.tia-info__close { margin-left: auto; }
.tia-info__layout { display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; }
.tia-info__nav {
  display: flex; gap: 4px; padding: 8px 10px; overflow-x: auto; background: var(--tia-bg);
  border-bottom: 1px solid var(--tia-line); scrollbar-width: thin;
}
.tia-info__tab {
  position: relative; display: inline-flex; flex: none; align-items: center; gap: 6px; min-height: 34px; margin: 0;
  padding: 6px 10px; border: 0; border-radius: 999px; background: transparent; color: var(--tia-muted);
  font: 600 13px/1.25 var(--tia-font); white-space: nowrap; cursor: pointer;
}
.tia-info__tab:hover { background: var(--tia-track); color: var(--tia-fg); }
.tia-info__tab[aria-selected="true"] { background: var(--tia-brand-wash); color: var(--tia-ink); }
.tia-info__tab:focus-visible { outline: 2px solid var(--tia-focus); outline-offset: 1px; }
.tia-info__dot {
  flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--tia-tone-danger-fg);
}
.tia-info__body {
  display: grid; align-content: start; gap: 12px; min-height: 0; padding: 12px; overflow-y: auto;
  overscroll-behavior: contain;
}
.tia-info__panel { display: grid; gap: 12px; min-width: 0; }
.tia-info__panel[hidden] { display: none; }
.tia-info__foot {
  display: grid; gap: 8px; padding: 10px 16px 12px; background: var(--tia-bg); border-top: 1px solid var(--tia-line);
}
.tia-info__foot .tia-profile__actions { justify-content: flex-end; }
.tia-info__foot .tia-profile__foot { text-align: right; }
.tia-info__foot .tia-feedback, .tia-info__foot .tia-profile__conflict { margin: 0; }
@container (min-width: 600px) {
  .tia-info__layout { grid-template-columns: 210px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
  .tia-info__nav {
    flex-direction: column; gap: 2px; padding: 12px 8px; overflow: visible; border-right: 1px solid var(--tia-line);
    border-bottom: 0;
  }
  .tia-info__tab { border-radius: var(--tia-r-control); white-space: normal; text-align: left; }
  .tia-info__body { padding: 16px; }
}
/* The roles' summaries and the skills from the resume chosen: one line and Fill From Resume. */
.tia-info__facts {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 10px 12px; border-radius: var(--tia-r-row);
  background: var(--tia-brand-wash); font-size: 13px;
}
.tia-info__facts > .tia-icon { color: var(--tia-ink); }
.tia-info__facts-line { flex: 1 1 12em; min-width: 0; }
.tia-info__facts[data-resume-facts="refused"] .tia-info__facts-line { color: var(--tia-tone-danger-fg); }
/* The template galleries: each template a card of its picture (TemplateThumb.tsx, styled with the template list's in
   v5-styles), its name and whose it is, as TailorIT's own template cards; the radio hidden (still what Tab and the
   arrows move), the chosen one ringed in ink and ticked. */
.tia-gallery {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 12px; min-width: 0; margin: 0;
  padding: 2px; border: 0;
}
.tia-gallery__item {
  position: relative; display: grid; align-content: start; gap: 4px; padding: 8px; border: 1px solid var(--tia-line);
  border-radius: var(--tia-r-row); background: var(--tia-bg); cursor: pointer; text-align: left;
}
.tia-gallery__item:hover { border-color: var(--tia-input); }
.tia-gallery__item[data-chosen] { border-color: var(--tia-ink); box-shadow: 0 0 0 1px var(--tia-ink); }
.tia-gallery__item:has(.tia-gallery__radio:focus-visible) { outline: 2px solid var(--tia-focus); outline-offset: 2px; }
.tia-gallery__radio {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%);
  white-space: nowrap; border: 0;
}
.tia-gallery__item > .tia-thumb { margin-bottom: 4px; }
.tia-gallery__name { font: 600 13px/1.3 var(--tia-font); color: var(--tia-fg); overflow-wrap: anywhere; }
.tia-gallery__meta { font-size: 12px; color: var(--tia-muted); }
@media (forced-colors: active) {
  .tia-profile__section { border: 1px solid CanvasText; }
  .tia-info { border: 1px solid CanvasText; }
  .tia-gallery__item[data-chosen] { outline: 2px solid Highlight; }
}
`;
