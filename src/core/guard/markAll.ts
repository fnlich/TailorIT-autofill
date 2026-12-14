/*
 * The "mark all" check (docs/design/core.md §7.7, docs/ARCHITECTURE.md "Mark-all"; the spec's "Never mark all"). Every
 * selection comes from a profile value mapped through the matcher, and page text never adds one, so a planned
 * selection that marks a whole group means something went wrong. Before any write to a group of more than two options:
 * - mark-all-aborted when the selection after the write would cover every selectable option, an exclusive one ("None
 *   of the above", a decline) left aside: stronger than "equals every option", which a trap could dodge by adding a
 *   "None of the above";
 * - exceeds-profile-set when the options this field would hold for the person (those added, and wanted ones already
 *   selected) outnumber the profile's values. Options the page itself had selected are not ours: they are reported,
 *   never unticked, and do not count here.
 * When the page had already selected every option, nothing is added at all (preselected-left-untouched, flagged).
 * "Select all that apply" is never treated as an attack: it means the ones that apply to the profile. The worker runs
 * the check with the profile's set size and the vocabulary's exclusive options; the frame, which has neither, runs the
 * cover test alone over what it can see.
 * 2026-12-14 (the owner: "Tick them all"): the one exception is a group of the days, shifts or kinds of work the person
 * chose (COVER_PATHS), written from the profile's own choices: when every box there matches one of them, the group is
 * ticked whole (coverAllowed). The other checks still apply to it, and the cover test to every other group.
 */
import type { ReasonCode } from '../types/fill';
import type { FieldCategory, ValueOrigin } from '../types/intent';

/** A group needs more than this many selectable options for the cover test to apply. */
export const MARK_ALL_MIN_OPTIONS = 2;

/** 2026-12-14 (the owner: "Tick them all", only for days, shifts and kinds of work): the profile choices, by path, that
 *  may tick a whole group, and the categories they answer. */
export const COVER_PATHS: ReadonlySet<string> = new Set(['preferences.availableDays', 'preferences.shifts',
  'preferences.employmentTypes']);
export const COVER_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['availability.days',
  'availability.shifts', 'preferences.employmentType']);

/** Whether a write from this origin may tick a whole group: the profile's own days, shifts or kinds of work. The frame,
 *  which has no category, reads the origin alone; the worker and the planner give the category too. */
export function coverAllowedFor(origin: ValueOrigin | null | undefined, category?: FieldCategory): boolean {
  return origin?.provenance === 'profile' && origin.transform === undefined && COVER_PATHS.has(origin.path)
    && (category === undefined || COVER_CATEGORIES.has(category));
}

/** One option as the check reads it. */
export interface MarkAllOption {
  index: number;
  /** Usable (not a placeholder, something left after the injected-text cut) and enabled. */
  selectable: boolean;
  /** Excludes every other choice: "None of the above" or a decline. */
  exclusive: boolean;
  /** Selected before the write. */
  selected: boolean;
}

/** What the check reads of one planned multi-select write. */
export interface MarkAllInput {
  options: readonly MarkAllOption[];
  /** The indices the write adds. */
  added: readonly number[];
  /** How many of the already selected options are wanted (the planner's keep); 0 when unknown (the frame). */
  kept?: number;
  /** How many values the profile's set holds; omitted where unknown (the frame). */
  profileSetSize?: number;
  /** The write may tick the whole group (coverAllowedFor): the cover test is waived, the other checks are not. */
  coverAllowed?: boolean;
}

/** The check's answer: pass, or why the write is aborted. `covers`: the write ticks the whole group, as
 *  `coverAllowed` let it. */
export type MarkAllVerdict = { ok: true; covers?: true } | { ok: false; reason: Extract<ReasonCode, 'mark-all-aborted' |
  'exceeds-profile-set' | 'preselected-left-untouched'> };

/** Checks one planned multi-select write before anything is written (§7.7). */
export function checkMarkAll(input: MarkAllInput): MarkAllVerdict {
  const selectable = input.options.filter((option) => option.selectable && !option.exclusive);
  const added = new Set(input.added);
  if (selectable.length > 0 && selectable.every((option) => option.selected)) {
    return added.size === 0 ? { ok: true } : { ok: false, reason: 'preselected-left-untouched' };
  }
  if (added.size === 0) return { ok: true };
  const covers = selectable.length > MARK_ALL_MIN_OPTIONS
    && selectable.every((option) => option.selected || added.has(option.index));
  if (covers && input.coverAllowed !== true) return { ok: false, reason: 'mark-all-aborted' };
  if (input.profileSetSize !== undefined && added.size + (input.kept ?? 0) > input.profileSetSize) {
    return { ok: false, reason: 'exceeds-profile-set' };
  }
  return covers ? { ok: true, covers: true } : { ok: true };
}
