/*
 * The practice page's reads (2026-12-07, docs/SPEC-AMENDMENTS.md §32): whether the extension is connected (auth/status,
 * as every page reads it), and, when it is, the person's profile without its sensitive part (panel/profile,
 * `sensitive: false`) and their resumes' titles (panel/resumeFacts; 2026-12-15, the list alone, `facts: false`), each
 * asked once per load, so the practice fills with their own details. Nothing else is ever asked: not the profile check
 * (the gaps are worked out here from the profile read, shared/profile-gaps.ts), and nothing again on focus or
 * visibility.
 *
 * - The one exception: a page loaded not connected that turns connected (the person connected from the done view, or
 *   elsewhere) reads once more, and the banner then offers Practice With My Profile; it never restarts by itself.
 * - 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 *   profiles. They will be fetched from resume."): no resume's roles or skills are asked for (`facts: false`); only
 *   each resume's title and whether it is the default reach state, its id dropped as it lands. The profile lives in
 *   React state alone: never logged, stored or sent on.
 * - A refused read (not connected, the worker's limit, TailorIT unavailable) leaves the practice on the sample.
 * - StrictMode's second run of an effect asks nothing again: a ref guards each read.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { AutofillProfile } from '../../contract/tailorit';
import type { AuthStatus } from '../../messaging/schemas';
import type { PagePlatform } from '../../platform/types';
import { request } from '../page/request';
import { useAuthStatus } from '../page/use-auth';
import type { PracticeResume } from './practice';

/** What a read of the person's details came to: their profile and resumes, or refused. */
export type PracticeRead =
  | { state: 'read'; profile: AutofillProfile; resumes: readonly PracticeResume[] }
  | { state: 'refused' };

export interface PracticeData {
  /** auth/status (null until the first answer), and how to read it again (after Connect). */
  status: AuthStatus | null;
  refresh(): void;
  /** Whether the first answer said connected: undefined until it came. */
  connectedAtLoad: boolean | undefined;
  /** The latest read of the person's details (null: none asked, or one on its way). */
  read: PracticeRead | null;
  /** A read is on its way. */
  reading: boolean;
}

/** Reads the person's details once, when connected (module header). */
export function usePracticeData(platform: PagePlatform, anchor: RefObject<Element | null>): PracticeData {
  const auth = useAuthStatus(platform, anchor);
  const connected = auth.status?.connection === 'connected';
  const [connectedAtLoad, setConnectedAtLoad] = useState<boolean | undefined>(undefined);
  if (auth.status !== null && connectedAtLoad === undefined) {
    // React's pattern for state that follows what is read: set while rendering, once, from the first answer.
    setConnectedAtLoad(auth.status.connection === 'connected');
  }
  const [read, setRead] = useState<PracticeRead | null>(null);
  /** Whether the read was asked: once per load, at load or after a connection made while the page is open. */
  const asked = useRef(false);

  useEffect(() => {
    if (!connected || asked.current) return;
    asked.current = true;
    void Promise.all([
      request(platform, { v: 1, type: 'panel/profile', sensitive: false }),
      request(platform, { v: 1, type: 'panel/resumeFacts', facts: false }),
    ]).then(([profile, facts]) => {
      if (!profile.ok) {
        setRead({ state: 'refused' });
        return;
      }
      // Each resume's title and default flag alone: the ids stop here (2026-12-15: no roles or skills are asked).
      const resumes = facts.ok && facts.data.outcome === 'ready'
        ? facts.data.resumes.map((resume) => ({ label: resume.label, isDefault: resume.isDefault })) : [];
      setRead({ state: 'read', profile: profile.data.profile, resumes });
    });
  }, [connected, platform]);

  return {
    status: auth.status,
    refresh: auth.refresh,
    connectedAtLoad,
    read,
    reading: connected && read === null,
  };
}
