var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "tryFillAdpSignIn", () => tryFillAdpSignIn);
var _autofillSignupInformation = require("~api/autofill-signup-information"),
  _cancellation = require("~contents/methods/cancellation"),
  _autofillInfo = require("~store/autofillInfo"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _signinCredentials = require("./signin-credentials");
async function tryFillAdpSignIn(progressTracker, onSignInFormFound) {
  let fields = (0, _signinCredentials.findAdpSignInFields)();
  if (console.debug("[ADP][SignIn] surface check", { foundForm: !!fields }),
    !fields) return false;
  onSignInFormFound(), progressTracker.clear();
  let roles = fields.password ? ["email", "password"] : ["email"];
  progressTracker.setFieldsRequiredStatus(roles.map(role => ({ label: "email" === role ? "Email" : "Password", required: true })));
  let[autofillInfo, signupInfo] = await Promise.all([
    (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(true).catch(() => null),
    (0, _workdaySignupInfo.getWorkdaySignupInformation)().catch(() => null)
  ]);
  (0, _cancellation.checkpoint)();
  let registrationEmail = (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(autofillInfo).trim(),
    localPassword = signupInfo?.password ?? "",
    fillResult = await (0, _signinCredentials.fillAdpSignInCredentials)({
      email: registrationEmail,
      password: localPassword,
      beforeWrite: _cancellation.checkpoint
    });
  for (let role of ((0, _cancellation.checkpoint)(),
    console.info("[ADP][SignIn] credential fill", {
      hasRegistrationEmail: !!registrationEmail,
      hasLocalPassword: !!localPassword,
      foundForm: fillResult.foundForm,
      filledRoles: fillResult.filledRoles,
      skippedExistingRoles: fillResult.skippedExistingRoles,
      rejectedRoles: fillResult.rejectedRoles
    }),
    roles)) {
    let label = "email" === role ? "Email" : "Password";
    fillResult.filledRoles.includes(role) || fillResult.skippedExistingRoles.includes(role)
      ? progressTracker.updateFilledProgress(label)
      : progressTracker.updateMissedProgress(label)
  }
  return true
}
