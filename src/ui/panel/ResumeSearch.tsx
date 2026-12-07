/*
 * 2026-12-06 (the owner, with a picture: "if arrow button is clicked, search box will be shown (as attached image).
 * dropdown size should also be fixed"): the Resume card's choice of resume, as a search box in the resume's row.
 *
 * - The row's arrow (or the resume's name) opens it in the row's place: "Search..." with the arrow at its right, the
 *   resume's icons still at the row's right, and under it the dropdown, as wide as the box and at most
 *   `.tia-combo__list`'s height, scrolling beyond. Each resume is one line, a long name ending in "…" (its whole name
 *   its tooltip); the account's default says "(default)" and the one attached now is highlighted.
 * - The list is the account's resumes (panel/resumes, read as it opens), the default first, then as the folders order
 *   them (Uploaded, Edited, Tailored newest first: resume-folders.ts); typing keeps the ones whose name holds every
 *   word typed, accents and case aside.
 * - A WAI-ARIA combobox: the box keeps the focus, ArrowUp and ArrowDown move through the list (aria-activedescendant),
 *   Enter chooses, Escape closes. A choice, the arrow, Escape, or a press or the focus anywhere outside closes it.
 * - Under the list, "Apply Without Resume" (or attach one again) and "Use TailorIT's Choice", as the picker had them.
 * Presentational: the list comes from `loadResumes`, and a choice goes out through `chooseResume` and `setWithout`.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { JobCard, ResumeListAnswer } from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { Icon } from '../brand/Icon';
import type { ResumeLineActions } from './JobCard';
import { foldersOf } from './resume-folders';

const WORDS = COPY.docCards.resumeSearch;

type Answered = Extract<JobCard, { state: 'answered' }>;
type Item = ResumeListAnswer['items'][number];

/** How the search closed: a choice, the arrow, Escape (the focus goes back to the resume's name), or a press or the
 *  focus outside it (the focus stays where the person put it). */
export type SearchClose = 'chosen' | 'arrow' | 'escape' | 'outside';

/** The list's order (module header): the account's default first, then the folders' order. Pure. */
export function searchOrderOf(items: readonly Item[]): Item[] {
  const ordered = foldersOf(items).flatMap((group) => group.items);
  const first = ordered.filter((item) => item.isDefault === true);
  return [...first, ...ordered.filter((item) => item.isDefault !== true)];
}

/** A text as the search compares it: no accents, lower case, one space between words. */
function folded(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** The items whose name holds every word of `query` (module header). Pure. */
export function matchingResumes(items: readonly Item[], query: string): Item[] {
  const words = folded(query).split(' ').filter((word) => word !== '');
  if (words.length === 0) return [...items];
  return items.filter((item) => {
    const name = folded(item.label);
    return words.every((word) => name.includes(word));
  });
}

type ListState = { state: 'loading' } | { state: 'failed' } | { state: 'open'; items: Item[] };

export function ResumeSearch({ card, loadResumes, chooseResume, setWithout, onClose }: { card: Answered;
  onClose(how: SearchClose): void } & Pick<ResumeLineActions, 'loadResumes' | 'chooseResume' | 'setWithout'>) {
  const [list, setList] = useState<ListState>({ state: 'loading' });
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (index: number) => `${baseId}-option-${index}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  // Closed once: the box's blur as it goes (a choice took it away) says nothing more.
  const closed = useRef(false);
  const close = useRef((how: SearchClose) => {
    if (closed.current) return;
    closed.current = true;
    onCloseRef.current(how);
  });
  const without = card.withoutResume === true;
  const { resume } = card;

  // Read once as it opens; an answer after it closed changes nothing.
  const load = useRef(loadResumes);
  useEffect(() => {
    let live = true;
    void load.current().then((items) => {
      if (!live) return;
      if (items === null) {
        setList({ state: 'failed' });
        return;
      }
      const ordered = searchOrderOf(items);
      setList({ state: 'open', items: ordered });
      setActive(ordered.findIndex((item) => item.current));
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // A press outside closes it: listened for where the panel's own presses arrive (the side panel's document, or the
  // sidebar's shadow root, whose presses a page's document sees only as its host's).
  useEffect(() => {
    const root = rootRef.current;
    if (root === null) return undefined;
    const scope = root.getRootNode() as Document | ShadowRoot;
    const onPress = (event: Event) => {
      if (!(event.target instanceof Node) || !root.contains(event.target)) close.current('outside');
    };
    scope.addEventListener('pointerdown', onPress, true);
    return () => scope.removeEventListener('pointerdown', onPress, true);
  }, []);

  const shown = useMemo(() => (list.state === 'open' ? matchingResumes(list.items, query) : []), [list, query]);

  // The active option stays in sight as the keys move it.
  useEffect(() => {
    if (active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active, shown]);

  const choose = (resumeId: string | null) => {
    close.current('chosen');
    chooseResume(resumeId);
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (shown.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((was) => (was < 0 ? (step > 0 ? 0 : shown.length - 1) : Math.min(shown.length - 1, Math.max(0, was + step))));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = shown[active];
      if (item !== undefined) choose(item.id);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close.current('escape');
    }
  };

  const note = list.state === 'loading' ? COPY.job.picker.loading : list.state === 'failed' ? COPY.job.picker.failed
    : list.items.length === 0 ? COPY.job.picker.empty : shown.length === 0 ? WORDS.noMatch(query.trim()) : null;
  const activeShown = active >= 0 && active < shown.length;

  return (
    <div className="tia-combo" ref={rootRef} data-resume-picker=""
      onBlur={(event) => {
        // The focus left for somewhere outside (another control, the page, another window).
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) close.current('outside');
      }}>
      <div className="tia-combo__box">
        <input ref={inputRef} className="tia-combo__input" type="text" role="combobox" placeholder={WORDS.placeholder}
          aria-label={WORDS.label} aria-autocomplete="list" aria-expanded="true" aria-controls={listId}
          aria-activedescendant={activeShown ? optionId(active) : undefined} autoComplete="off" spellCheck={false}
          value={query} data-resume-search=""
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKey} />
        <button type="button" className="tia-combo__arrow" aria-label={WORDS.close} aria-expanded="true"
          aria-controls={listId} data-job-action="change" onClick={() => close.current('arrow')}>
          <Icon name="chevron-up" size={16} />
        </button>
      </div>
      {/* Presses in the dropdown keep the focus in the box. */}
      <div className="tia-combo__pop" data-resume-pop="" onMouseDown={(event) => event.preventDefault()}>
        <ul ref={listRef} id={listId} className="tia-combo__list" role="listbox" aria-label={WORDS.list}>
          {shown.map((item, index) => (
            <li key={item.id} id={optionId(index)} className="tia-combo__option" role="option"
              aria-selected={item.current} data-index={index} data-active={index === active ? '' : undefined}
              data-resume-choice="" data-resume-default={item.isDefault === true ? '' : undefined} title={item.label}
              onMouseMove={() => {
                if (index !== active) setActive(index);
              }}
              onClick={() => choose(item.id)}>
              <span className="tia-combo__label">{item.label}</span>
              {item.isDefault === true && <span className="tia-combo__default">{` ${WORDS.isDefault}`}</span>}
            </li>
          ))}
        </ul>
        {note !== null && <p className="tia-combo__note" role="status">{note}</p>}
        {setWithout !== undefined || (!without && resume?.reason === 'chosen') ? (
          <div className="tia-combo__actions">
            {setWithout !== undefined && !without && (
              <button type="button" className="tia-combo__action" data-resume-choice="without" onClick={() => {
                close.current('chosen');
                setWithout(true);
              }}>{COPY.job.withoutResume}</button>
            )}
            {setWithout !== undefined && without && (
              <button type="button" className="tia-combo__action" data-resume-choice="with" onClick={() => {
                close.current('chosen');
                setWithout(false);
              }}>{COPY.job.picker.suggested}</button>
            )}
            {!without && resume?.reason === 'chosen' && (
              <button type="button" className="tia-combo__action" data-resume-choice="suggested"
                onClick={() => choose(null)}>{COPY.job.picker.suggested}</button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
