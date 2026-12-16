/*
 * The basis of a right to work (the owner's decisions of 2026-11-01, docs/SPEC-AMENDMENTS.md §11; the live BeyondTrust
 * form): a work-authorization question whose options say on what basis the person may work, not yes or no: "I have the
 * right to work in the country of employment on a permanent basis", "I have or will obtain a work permit not requiring
 * sponsorship/immigration support from BeyondTrust", "I will require sponsorship or other immigration support to obtain
 * the right to work in the country of employment". The polarity rule finds no yes among them, so each option is read
 * by its meaning, never by its exact words:
 * - sponsorship: it names sponsorship (or immigration or visa support, an H-1B) and no word right before it denies the
 *   need ("I will require sponsorship", "Visa holder, sponsorship required");
 * - permanent: it names a permanent right (permanent, a citizen, a green card, indefinite leave, settled status) and no
 *   permit or visa, and any sponsorship it names is denied ("Citizen / Permanent Resident"); a non-citizen is none
 *   (jr6 RULES, JZ-7: "Non-citizen allowed to work for any employer");
 * - permit: it names a permit or a visa, no permanent right, and denies needing sponsorship ("a work permit not
 *   requiring sponsorship", "Visa holder (no sponsorship needed)");
 * - none (jr6 RULES, SR-12: SmartRecruiters' Xplor, "I do not currently have any US work rights"): it denies any right
 *   to work, or any authorization.
 * A list is a basis set when every option it offers (a placeholder, a decline, "Other" and "None of the above" aside)
 * reads as exactly one of these, none with injected text cut, and it offers the permanent one and the sponsorship one.
 * jr6 RULES (SR-12): a class may hold several options ("I am a US citizen" and "I am a US lawful permanent resident
 * (Green Card holder)", both permanent): the policy chooses among them by the person's status. Any other list is read as
 * before. Which option the person's answers give is the policy's (policy.ts legalValue); this file only reads the
 * options. Pure: page text is read, nothing is kept.
 *
 * 2026-12-16 (the owner's Ashby screenshot, "Which best describes your work eligibility?": "I'm based in the US and
 * authorized to work here without sponsorship", "I'm based in the US but will need visa sponsorship now or in the
 * future", "I'm based outside the US", handed to the person) two more readings:
 * - authorized: the right to work held with a need of sponsorship denied, and no permanent right or permit named
 *   ("authorized to work here without sponsorship", "I am authorized to work in the US and do not require
 *   sponsorship"): a citizen's, a permanent resident's and a visa holder's alike. It stands for the permanent option in
 *   a list that offers neither a permanent nor a permit one; a list offering it beside either is no basis set;
 * - where the person is based: an option may say the person is based, located, living or residing in one country, or
 *   outside it (placeOf); one that says only that they are outside it is elsewhere. A list whose options say so is a
 *   located set when every place they name is the same one country; the person's address then decides which options
 *   are theirs before their answers do (policy.ts locatedBasisValue).
 */
import { prepareOptions } from '../matcher/prepare';
import { normalize } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { Vocab } from '../vocab/types';
import { placesNamed } from './policy';

/** What a basis option says of the person's right to work. */
export const BASIS_CLASSES = ['permanent', 'permit', 'sponsorship', 'none', 'authorized', 'elsewhere'] as const;
export type BasisClass = (typeof BASIS_CLASSES)[number];

/** Sponsorship, or the support that stands for it. */
const SPONSOR = /\b(?:sponsor\w*|immigration\s+(?:support|assistance|help)|visa\s+(?:support|assistance|transfer)|h\s?1\s?b)\b/;
/** A need of sponsorship denied right before it ("not requiring sponsorship", "no sponsorship", "don't need visa
 *  support", "without any sponsorship"), or right after it ("sponsorship not required"). A denial further off belongs
 *  to another clause ("I am not a citizen and will require sponsorship"). */
const SPONSOR_DENIED = /\b(?:not|no|never|without|dont|doesnt|wont|nor)\s+(?:\w+\s+)?(?:requir\w*|need\w*|sponsor\w*|immigration\s+(?:support|assistance|help)|visa\s+(?:support|assistance))\b|\bsponsor\w*\s+(?:is\s+|are\s+)?(?:not|never)\s+(?:required|needed|necessary)\b/;
/** A permanent right to work. */
const PERMANENT = /\b(?:permanent\w*|citizen\w*|green\s+card\w*|indefinite\w*|settled\s+status|naturali[sz]ed)\b/;
/** jr6 RULES (JZ-7): a non-citizen, which PERMANENT's "citizen" must never read as one. */
const NON_CITIZEN = /\bnon\s?citizens?\b/g;
/** A permit or a visa held. */
const PERMIT = /\b(?:permits?|visas?|ead|temporar\w*)\b/;
/** jr6 RULES (SR-12): no right to work at all ("I do not currently have any US work rights", "I am not authorized to
 *  work in the US"). */
const NO_RIGHT = /\b(?:do\s+not|dont|does\s+not|doesnt|not|no)\s+(?:currently\s+)?(?:have\s+|hold\s+|possess\s+)?(?:a\s+|any\s+)?(?:legal\s+)?(?:\w+\s+)?(?:work\s+rights?|rights?\s+to\s+work|work\s+authori[sz]ation)\b|\bnot\s+(?:currently\s+)?(?:legally\s+)?(?:authori[sz]ed|eligible|permitted|entitled)\s+to\s+work\b/;

/** 2026-12-16 (the owner's Ashby screenshot): the right to work held, as an option states it ("authorized to work
 *  here", "eligible to work in the US", "I have the right to work"). */
const HOLDS_RIGHT = /\b(?:authori[sz]ed|eligible|permitted|entitled|able)\s+to\s+(?:legally\s+|lawfully\s+)?work\b|\b(?:have|hold)\s+(?:the\s+|a\s+)?(?:legal\s+)?right\s+to\s+work\b/;
/** 2026-12-16: where an option says the person is, in its own words with apostrophes and abbreviations' dots dropped
 *  ("Im based in the US", "I am not located in the United States", "Located outside of the US", "Outside the US"): the
 *  verb (needed unless the place is one outside), a negation before it, the preposition and the place, up to the next
 *  clause. Never a resident ("a permanent resident in the US" is a status, not where they are). */
const PLACE_CLAUSE = /\b(?:(not|never|dont|do\s+not)\s+)?(?:(?:currently|presently)\s+)?(?:(?:based|located|living|residing|reside|live)\s+(in|within|outside(?:\s+of)?)|(outside(?:\s+of)?))\s+((?:the\s+)?[^,;.()]+?)(?=\s+(?:and|but|or|so|with|without|who|which|however|yet|though|although)\b|\s*[,;.()\u2013\u2014]|\s+-\s|\s*$)/iu;
/** 2026-12-16: what an option that only says where the person is holds besides ("Im", "I am", "No,"). */
const PLACE_FILLER = /^(?:(?:i|im|i\s+am|am|currently|presently|now|and|but|or|so|yes|no)\s*)*$/;

/** An option's words as the rules read them: folded, its brackets' words kept, nothing left out. */
function wordsOf(label: string): string {
  return normalize(label.replace(/[()[\]]/g, ' '), 'label').folded;
}

/** What one option's label says of the person's right to work, or null when it says none of them. */
export function basisClassOf(label: string): BasisClass | null {
  const words = wordsOf(label);
  const sponsor = SPONSOR.test(words);
  const denied = sponsor && SPONSOR_DENIED.test(words);
  if (sponsor && !denied) return 'sponsorship';
  if (NO_RIGHT.test(words)) return 'none';
  const permanent = PERMANENT.test(words.replace(NON_CITIZEN, ' '));
  const permit = PERMIT.test(words);
  if (permanent && !permit) return 'permanent';
  if (permit && !permanent && denied) return 'permit';
  // 2026-12-16 (the owner's Ashby screenshot): the right held, sponsorship denied, no permanent right or permit named.
  if (!permanent && !permit && denied && HOLDS_RIGHT.test(words)) return 'authorized';
  return null;
}

/** 2026-12-16: where an option says the person is: the one country it names there, and whether they are in it. */
export interface BasisPlace {
  /** ISO alpha-2. */
  country: string;
  inside: boolean;
}

/** 2026-12-16 (the owner's Ashby screenshot): what an option says of where the person is (PLACE_CLAUSE: a place that
 *  names one country, nothing that may or may not be one), and its words without that clause; null when it says
 *  none. */
export function placeOf(label: string, vocab: Vocab): { place: BasisPlace; rest: string } | null {
  const text = label.replace(/['\u2018\u2019\u02bc`]/g, '')
    .replace(/\b(?:[A-Za-z]\.){2,}/g, (word) => word.replace(/\./g, ''));
  const found = PLACE_CLAUSE.exec(text);
  if (found === null) return null;
  const named = placesNamed(found[4]!, vocab);
  if (named.ambiguous || named.countries.length !== 1) return null;
  const outside = (found[2] ?? found[3] ?? '').toLowerCase().startsWith('outside');
  const negated = found[1] !== undefined;
  return { place: { country: named.countries[0]!, inside: outside === negated },
    rest: `${text.slice(0, found.index)} ${text.slice(found.index + found[0].length)}` };
}

/** 2026-12-16: one option read: its class, and where it says the person is (placeOf). An option that only says they
 *  are outside the country is elsewhere; one that only says they are in it is no basis option. */
function basisOptionOf(label: string, vocab: Vocab): { kind: BasisClass; place?: BasisPlace } | null {
  const placed = placeOf(label, vocab);
  if (placed === null) {
    const kind = basisClassOf(label);
    return kind === null ? null : { kind };
  }
  if (PLACE_FILLER.test(wordsOf(placed.rest))) {
    return placed.place.inside ? null : { kind: 'elsewhere', place: placed.place };
  }
  const kind = basisClassOf(placed.rest);
  return kind === null ? null : { kind, place: placed.place };
}

/** One basis option: its index among the field's options and its clean label; 2026-12-16: where it says the person is,
 *  when it says. */
export interface BasisOption {
  index: number;
  clean: string;
  place?: BasisPlace;
}

/** A basis set read: each class's options, in the list's order. */
export type BasisOptions = ReadonlyMap<BasisClass, readonly BasisOption[]>;

/** The field's options as a basis set (module header), or null: options not read (or read in part), an option with
 *  injected text cut, an option that reads as none of the classes, or no permanent or no sponsorship option.
 *  2026-12-16: the authorized option stands for the permanent one where neither a permanent nor a permit one is offered
 *  (never beside either), and the places options name are one country (basisCountryOf). */
export function readBasisOptions(spec: Pick<FieldSpec, 'options' | 'optionsPartial'>, vocab: Vocab): BasisOptions | null {
  if (spec.options === 'lazy' || spec.optionsPartial === true) return null;
  const options = new Map<BasisClass, BasisOption[]>();
  const countries = new Set<string>();
  for (const option of prepareOptions(spec.options, 'generic', vocab).list) {
    if (option.injected) return null;
    if (option.unusable || option.decline || option.other || option.exclusive) continue;
    const read = basisOptionOf(option.clean, vocab);
    if (read === null) return null;
    if (read.place !== undefined) countries.add(read.place.country);
    options.set(read.kind, [...(options.get(read.kind) ?? []),
      { index: option.index, clean: option.clean, ...(read.place === undefined ? {} : { place: read.place }) }]);
  }
  if (countries.size > 1) return null;
  const authorized = options.has('authorized');
  if (authorized && (options.has('permanent') || options.has('permit'))) return null;
  return (options.has('permanent') || authorized) && options.has('sponsorship') ? options : null;
}

/** 2026-12-16: the one country a located set's options say the person is in or outside of; undefined for a set whose
 *  options say nowhere. */
export function basisCountryOf(options: BasisOptions): string | undefined {
  for (const list of options.values()) {
    for (const option of list) if (option.place !== undefined) return option.place.country;
  }
  return undefined;
}

/** The class of the option at `index` in a basis set, or null when it is none of the set's. */
export function basisClassAt(options: BasisOptions, index: number): BasisClass | null {
  for (const [kind, list] of options) if (list.some((option) => option.index === index)) return kind;
  return null;
}

/** 2026-12-16: the option at `index` in a basis set, or undefined when it is none of the set's. */
export function basisOptionAt(options: BasisOptions, index: number): BasisOption | undefined {
  for (const list of options.values()) {
    const found = list.find((option) => option.index === index);
    if (found !== undefined) return found;
  }
  return undefined;
}
