import { SIGNUP_REGISTRATION_EMAIL_SECTION } from "../constants/api";
export { SIGNUP_REGISTRATION_EMAIL_SECTION };
export const resolveSignupRegistrationEmail = structuredData => {
  const registrationEmail = structuredData?.regenerationEmail;
  return typeof registrationEmail === "string" && registrationEmail.trim() ? registrationEmail : "";
};
export const buildSignupRegistrationEmailUpdateBody = email => ({
  updateSection: SIGNUP_REGISTRATION_EMAIL_SECTION,
  structuredData: {
    regenerationEmail: email.trim()
  }
});
