import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { checkpoint } from "../../fill/methods/cancellation";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { findAdpSignInFields, fillAdpSignInCredentials } from "./signin-credentials";
export async function tryFillAdpSignIn(progressTracker, onSignInFormFound) {
  const fields = findAdpSignInFields();
  console.debug("[ADP][SignIn] surface check", {
    foundForm: !!fields
  });
  if (!fields) return false;
  onSignInFormFound();
  progressTracker.clear();
  const roles = fields.password ? ["email", "password"] : ["email"];
  progressTracker.setFieldsRequiredStatus(roles.map(role => ({
    label: role === "email" ? "Email" : "Password",
    required: true
  })));
  const [autofillInfo, signupInfo] = await Promise.all([useAutofillInfoStore.getState().fetchAutofillInfo(true).catch(() => null), getWorkdaySignupInformation().catch(() => null)]);
  checkpoint();
  const registrationEmail = resolveSignupRegistrationEmail(autofillInfo).trim();
  const localPassword = signupInfo?.password ?? "";
  const fillResult = await fillAdpSignInCredentials({
    email: registrationEmail,
    password: localPassword,
    beforeWrite: checkpoint
  });
  for (const role of (checkpoint(), console.info("[ADP][SignIn] credential fill", {
    hasRegistrationEmail: !!registrationEmail,
    hasLocalPassword: !!localPassword,
    foundForm: fillResult.foundForm,
    filledRoles: fillResult.filledRoles,
    skippedExistingRoles: fillResult.skippedExistingRoles,
    rejectedRoles: fillResult.rejectedRoles
  }), roles)) {
    const label = role === "email" ? "Email" : "Password";
    if (fillResult.filledRoles.includes(role) || fillResult.skippedExistingRoles.includes(role)) progressTracker.updateFilledProgress(label);else progressTracker.updateMissedProgress(label);
  }
  return true;
}
