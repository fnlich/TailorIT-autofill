/*
 * The person's TailorIT (the build's origin), as the panel links to it: their autofill information, their tracker and
 * where they upload a resume. 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): moved out of Panel.tsx, so the practice page
 * (ui/tutorial) links to the same place as the set-up view's GO.
 */

/** The person's TailorIT (the build's origin): where their autofill information and their tracker live. */
export const TAILORIT_LINKS = {
  autofillInfo: `${__TAILORIT_ORIGIN__}/settings/autofill`,
  tracker: `${__TAILORIT_ORIGIN__}/tracker`,
  // v3.9.2 (E-5): where the person uploads a resume (TailorIT's Documents, its Resumes tab).
  resumes: `${__TAILORIT_ORIGIN__}/documents?tab=resumes`,
} as const;
