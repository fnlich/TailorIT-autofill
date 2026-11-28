/*
 * v3.9.1 (TailorIT's v391 AUTO; its SP PLAN X-g): Options › Job postings › "Add new jobs I open to TailorIT
 * automatically", on unless the person turns it off (the owner: "it will report the link to server automatically").
 * - On: a job posting the person opens (in a normal window) whose address TailorIT's posting patterns name is sent to
 *   TailorIT, which reads it from its platform and adds it to the jobs it shares (auto-add.ts). Off: nothing is sent by
 *   itself; the job card's Add stays the person's own.
 * - Where it lives: storage.local's AUTO_ADD_KEY, a boolean; absent (or anything else) reads as on, as the closed
 *   reports' switch does (report-closed-setting.ts). It is not in the settings object, which the content script parses:
 *   only the worker and the options page (through reports/newAuto) read and write it.
 */
import type { StorageArea } from '../platform/types';

/** storage.local: the switch (false: off; absent: on). */
export const AUTO_ADD_KEY = 'reports:newAuto';

/** Whether the job postings the person opens are sent to TailorIT by themselves: on unless the person turned it off (a
 *  storage that cannot be read reads as on, the default). */
export async function addNewJobsAutomatically(local: StorageArea): Promise<boolean> {
  try {
    return (await local.get(AUTO_ADD_KEY)) !== false;
  } catch {
    return true;
  }
}

/** The person's choice, kept; answers the switch as it reads after. */
export async function setAddNewJobsAutomatically(local: StorageArea, on: boolean): Promise<boolean> {
  await local.set({ [AUTO_ADD_KEY]: on });
  return addNewJobsAutomatically(local);
}
