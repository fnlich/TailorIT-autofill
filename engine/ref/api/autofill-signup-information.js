var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SIGNUP_REGISTRATION_EMAIL_SECTION",
    () => SIGNUP_REGISTRATION_EMAIL_SECTION
  ),
  parcelHelpers.export(
    exports,
    "resolveSignupRegistrationEmail",
    () => resolveSignupRegistrationEmail
  ),
  parcelHelpers.export(
    exports,
    "buildSignupRegistrationEmailUpdateBody",
    () => buildSignupRegistrationEmailUpdateBody
  );
let SIGNUP_REGISTRATION_EMAIL_SECTION = "regenerationEmail",
  resolveSignupRegistrationEmail = structuredData => {
    let registrationEmail = structuredData?.regenerationEmail;
    return "string" == typeof registrationEmail && registrationEmail.trim() ? registrationEmail : ""
  },
  buildSignupRegistrationEmailUpdateBody = email => ({
    updateSection: SIGNUP_REGISTRATION_EMAIL_SECTION,
    structuredData: { regenerationEmail: email.trim() }
  })
