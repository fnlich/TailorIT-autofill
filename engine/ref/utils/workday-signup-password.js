var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "validateWorkdayPassword", () => validateWorkdayPassword),
  parcelHelpers.export(exports, "isValidWorkdayPassword", () => isValidWorkdayPassword),
  parcelHelpers.export(
    exports,
    "shouldValidateWorkdayPasswordOnUpdate",
    () => shouldValidateWorkdayPasswordOnUpdate
  );
let SPECIAL_CHARACTER_REGEX = /[!@#$%^&*()_\-+=[\]{};':"\\|,.<>/?`~]/,
  PASSWORD_REQUIREMENTS = [
    {
      id: "minLength",
      label: "At least 12 characters",
      isMet: password => password.length >= 12
    },
    {
      id: "uppercase",
      label: "Uppercase letter",
      isMet: password => /[A-Z]/.test(password)
    },
    {
      id: "lowercase",
      label: "Lowercase letter",
      isMet: password => /[a-z]/.test(password)
    },
    { id: "number", label: "Number", isMet: password => /\d/.test(password) },
    {
      id: "specialCharacter",
      label: "Special character",
      isMet: password => SPECIAL_CHARACTER_REGEX.test(password)
    }
  ],
  validateWorkdayPassword = password => {
    let requirements = PASSWORD_REQUIREMENTS.map(requirement => ({
      id: requirement.id,
      label: requirement.label,
      isMet: requirement.isMet(password)
    }));
    return {
      isValid: requirements.every(requirement => requirement.isMet),
      requirements: requirements
    }
  },
  isValidWorkdayPassword = password => validateWorkdayPassword(password).isValid,
  shouldValidateWorkdayPasswordOnUpdate = password => password.trim().length > 0
