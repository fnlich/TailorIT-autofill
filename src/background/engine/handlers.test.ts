/*
 * The reference's background messages as the worker answers them (handlers.ts). 2026-12-09 (password FX1, iCIMS FX4):
 * the autofill information carries the job site's email, the Sign-up Information email, else the profile's, where the
 * reference's backend put the person's registration email (iCIMS's gate and Create a login read it); with no way to
 * read the Sign-up email, none, so a filler types none and never empties a box (engine/README.md).
 */
import { describe, expect, it } from 'vitest';
import { goldenProfile } from '../../core/plan/plan.testkit';
import type { Profile } from '../../core/types/profile';
import type { EngineFrom } from './bridge';
import { createEngineHandlers, type EngineHandlerDeps } from './handlers';

const FROM = { tabId: 3, frameId: 0, documentId: 'doc-1', url: 'https://careers-acme.icims.com/jobs/1/login' } as
  unknown as EngineFrom;

function handlers(registrationEmail?: () => Promise<string>, profile: Profile = goldenProfile()) {
  const deps = {
    profiles: { get: async () => ({ ok: true, value: { profile } }) },
    server: {}, letters: {}, search: {}, clientSearch: { step: () => ({}) },
    countryName: (alpha2: string) => (alpha2 === 'US' ? 'United States' : ''),
    runOf: () => null,
    answerRules: async () => ({ fill_data_list: [], profile_data: {} }),
    ...(registrationEmail === undefined ? {} : { registrationEmail }),
  } as unknown as EngineHandlerDeps;
  return createEngineHandlers(deps);
}

const infoOf = (answer: unknown) => answer as { regenerationEmail: string; personalInfo: { email: string } };

describe("the engine's autofill information", () => {
  it("carries the Sign-up Information email as the job site's", async () => {
    const answer = handlers(async () => 'signup@example.com');
    expect(infoOf(await answer('getAutofillInfo', {}, FROM)).regenerationEmail).toBe('signup@example.com');
    const profile = await answer('getUserProfile', {}, FROM) as { data: { userProfile: { profile: unknown } } };
    expect(infoOf(profile.data.userProfile.profile).regenerationEmail).toBe('signup@example.com');
    // The profile's own email is still its contact email.
    expect(infoOf(await answer('getAutofillInfo', {}, FROM)).personalInfo.email).toBe('alex.rivera.f7q2@example.com');
  });

  it("is the profile's email where none is saved, or its read fails", async () => {
    for (const read of [async () => '', async () => {
      throw new Error('storage');
    }]) {
      expect(infoOf(await handlers(read)('getAutofillInfo', {}, FROM)).regenerationEmail)
        .toBe('alex.rivera.f7q2@example.com');
    }
  });

  it('is none where the worker gives no way to read it, and never names a password', async () => {
    const answer = await handlers()('getAutofillInfo', { withAutoUpdate: true }, FROM) as { data: unknown };
    expect(infoOf(answer.data).regenerationEmail).toBe('');
    expect(JSON.stringify(answer)).not.toMatch(/password/i);
  });
});
