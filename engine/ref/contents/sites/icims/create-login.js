var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findIcimsCreateLoginFields", () => findIcimsCreateLoginFields),
  parcelHelpers.export(
    exports,
    "loadIcimsCreateLoginCredentials",
    () => loadIcimsCreateLoginCredentials
  ),
  parcelHelpers.export(
    exports,
    "fillIcimsCreateLoginCredentials",
    () => fillIcimsCreateLoginCredentials
  ),
  parcelHelpers.export(
    exports,
    "excludeIcimsCreateLoginCredentialRules",
    () => excludeIcimsCreateLoginCredentialRules
  ),
  parcelHelpers.export(
    exports,
    "getIcimsCreateLoginProgress",
    () => getIcimsCreateLoginProgress
  ),
  parcelHelpers.export(
    exports,
    "watchIcimsCreateLoginProgress",
    () => watchIcimsCreateLoginProgress
  ),
  parcelHelpers.export(
    exports,
    "syncIcimsCreateLoginProgress",
    () => syncIcimsCreateLoginProgress
  );
var _autofillSignupInformation = require("~api/autofill-signup-information"),
  _input = require("~contents/crawler/utils/input"),
  _enums = require("~core/enums"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _utils = require("./utils");
let CREATE_LOGIN_HEADING = "create a login",
  CREATE_LOGIN_GROUP_SELECTOR = 'form#profileForm div[role="group"], form#profileForm',
  CANDIDATE_SUBHEADER_SELECTOR = "h2.iCIMS_SubHeader.iCIMS_SubHeader_Candidate",
  BASIC_PROFILE_TITLE_SELECTOR = "h2#iCIMS_BasicProfilePane_Title",
  CREDENTIAL_FIELD_IDS = {
    login: "PersonProfileFields.Login",
    password: "PersonProfileFields.Password",
    confirmPassword: "PersonProfileFields.Password_Confirm"
  },
  CREDENTIAL_ROLES = Object.keys(CREDENTIAL_FIELD_IDS);
function hasCreateLoginHeading(group) {
  return Array.from(group.children)
    .some(child => {
      let headingText = (0, _utils.normalizeIcimsWhitespace)(child.textContent).toLowerCase();
      return "function" == typeof child.matches
        && (!!child.matches(BASIC_PROFILE_TITLE_SELECTOR) && "create your profile" === headingText
          || child.matches(CANDIDATE_SUBHEADER_SELECTOR)
            && (headingText === CREATE_LOGIN_HEADING || headingText.startsWith(`${CREATE_LOGIN_HEADING} `)))
    })
}
function findUniqueElementById(root, elementId) {
  let matches = root.querySelectorAll(`[id="${elementId}"]`);
  return 1 === matches.length ? matches[0] : null
}
function isValueField(element) {
  if (!element || "object" != typeof element) return false;
  let candidate = element;
  return "string" == typeof candidate.value && "boolean" == typeof candidate.disabled
}
function findIcimsCreateLoginFields(root = document, isVisible = _utils.isVisibleIcimsElement) {
  let groups = Array.from(root.querySelectorAll(CREATE_LOGIN_GROUP_SELECTOR)),
    credentialFields = {};
  for (let role of CREDENTIAL_ROLES) {
    let field = findUniqueElementById(root, CREDENTIAL_FIELD_IDS[role]);
    isValueField(field) && (credentialFields[role] = field)
  }
  let containsPasswordFields = group => [credentialFields.password, credentialFields.confirmPassword].every(passwordField => passwordField?.type === "password" && group.contains(passwordField)),
    visibleGroups = groups.filter(group => isVisible(group)),
    passwordGroups = visibleGroups.filter(containsPasswordFields),
    candidateGroups = passwordGroups.length ? passwordGroups : visibleGroups.filter(hasCreateLoginHeading),
    innermostGroups = candidateGroups.filter(group => !candidateGroups.some(otherGroup => otherGroup !== group && group.contains(otherGroup)));
  if (1 !== innermostGroups.length) return { group: null, fields: {} };
  let loginGroup = innermostGroups[0], groupFields = {};
  for (let role of CREDENTIAL_ROLES) {
    let field = credentialFields[role];
    field && loginGroup.contains(field) && (groupFields[role] = field)
  }
  return { group: loginGroup, fields: groupFields }
}
async function loadIcimsCreateLoginCredentials(profile, getSignupInformation = _workdaySignupInfo.getWorkdaySignupInformation) {
  let signupInfo = await getSignupInformation().catch(() => null);
  return {
    registrationEmail: (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(profile),
    password: signupInfo?.password ?? ""
  }
}
async function fillIcimsCreateLoginCredentials({
  root: root = document,
  registrationEmail: registrationEmail,
  password: password,
  overwritePassword: overwritePassword = false,
  isVisible: isVisible = _utils.isVisibleIcimsElement,
  writeValue: writeValue = _input.fillDefaultInputField
}) {
  let{ group: group, fields: fields } = findIcimsCreateLoginFields(root, isVisible),
    result = {
      foundSection: null !== group,
      foundRoles: [],
      filledRoles: [],
      skippedExistingRoles: [],
      rejectedRoles: []
    };
  if (!group) return result;
  for (let role of CREDENTIAL_ROLES) {
    let field = fields[role];
    if (!field) continue;
    result.foundRoles.push(role);
    let desiredValue = "login" === role ? registrationEmail.trim() : password,
      shouldWriteRegistrationEmail = "login" === role && !!desiredValue && field.value !== desiredValue,
      shouldOverwritePassword = "login" !== role && overwritePassword && !!password,
      isWritable = !field.disabled && !field.readOnly && isVisible(field);
    if ("login" === role
      && console.info(`[IcimsCreateLogin] ${JSON.stringify({
        reason: "registration-email-policy",
        hasRegistrationEmail: !!registrationEmail.trim(),
        hasExistingValue: !!field.value.trim(),
        existingMatchesRegistration: field.value === registrationEmail.trim(),
        action: isWritable ? shouldWriteRegistrationEmail ? "write-registration-email" : "preserve-existing" : "skip-unwritable"
      })}`),
      isWritable) {
      if (field.value.trim() && !shouldWriteRegistrationEmail && !shouldOverwritePassword) {
        result.skippedExistingRoles.push(role);
        continue
      }
      if (("confirmPassword" !== role || fields.password && fields.password.value === password) && desiredValue) {
        try {
          await writeValue(field, desiredValue)
        } catch {
          result.rejectedRoles.push(role);
          continue
        }
        field.value === desiredValue ? result.filledRoles.push(role) : result.rejectedRoles.push(role)
      }
    }
  }
  return result
}
function excludeIcimsCreateLoginCredentialRules(rules, root = document, isVisible = _utils.isVisibleIcimsElement) {
  let{ group: group, fields: fields } = findIcimsCreateLoginFields(root, isVisible);
  if (!group) return rules;
  let credentialInputs = new Set(Object.values(fields)),
    excludeRules = ruleList => ruleList.flatMap(rule => {
      if (credentialInputs.has(rule.$input)) return [];
      if (rule.type !== _enums.FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
      let remainingChildren = excludeRules(rule.children);
      return remainingChildren.length > 0 ? [{ ...rule, children: remainingChildren }] : []
    });
  return excludeRules(rules)
}
function getIcimsCreateLoginProgress(hasSavedPassword, root = document, isVisible = _utils.isVisibleIcimsElement) {
  let{ group: group, fields: fields } = findIcimsCreateLoginFields(root, isVisible);
  if (!group) return [];
  let roleLabels = {
    login: "Email/Login",
    password: "Password",
    confirmPassword: "Password (Re-enter)"
  };
  return CREDENTIAL_ROLES.flatMap(role => {
    let field = fields[role];
    if (!field || field.disabled || !isVisible(field)) return [];
    let isFilled = !!field.value.trim() && ("confirmPassword" !== role || field.value === fields.password?.value);
    return [
      {
        label: roleLabels[role],
        required: true,
        type: "text",
        options: [],
        filled: isFilled,
        metadata: {
          localCredential: { setupRequired: "login" !== role && !isFilled && !hasSavedPassword }
        }
      }
    ]
  })
}
function watchIcimsCreateLoginProgress({
  hasSavedPassword: hasSavedPassword,
  readCredentials: readCredentials,
  publish: publish,
  storageChanges: storageChanges,
  eventTarget: eventTarget,
  fill: fill = fillIcimsCreateLoginCredentials,
  credentialsChangedEvent: credentialsChangedEvent,
  isCredentialInput: isCredentialInput = input => ["PersonProfileFields.Password", "PersonProfileFields.Password_Confirm", "PersonProfileFields.Login"].includes(input.id)
}) {
  let isActive = true,
    refillQueue = Promise.resolve(),
    publishProgress = () => {
      isActive && publish(hasSavedPassword)
    },
    handleStorageChange = (changes, areaName) => {
      "local" === areaName
        && "WORKDAY_SIGNUP_INFORMATION" in changes
        && (refillQueue = refillQueue.then(async() => {
            if (!isActive) return;
            let credentials = await readCredentials();
            isActive && (hasSavedPassword = !!credentials.password,
              await fill(credentials),
              publishProgress())
          })
          .catch(publishProgress))
    },
    handleInputChange = event => {
      let target = event.target;
      target && isCredentialInput(target) && publishProgress()
    },
    handleCredentialsChanged = () => handleStorageChange({ WORKDAY_SIGNUP_INFORMATION: true }, "local");
  return credentialsChangedEvent && eventTarget.addEventListener(credentialsChangedEvent, handleCredentialsChanged),
    storageChanges.addListener(handleStorageChange),
    eventTarget.addEventListener("input", handleInputChange),
    eventTarget.addEventListener("change", handleInputChange),
    publishProgress(),
    () => {
      isActive = false,
        credentialsChangedEvent && eventTarget.removeEventListener(credentialsChangedEvent, handleCredentialsChanged),
        storageChanges.removeListener(handleStorageChange),
        eventTarget.removeEventListener("input", handleInputChange),
        eventTarget.removeEventListener("change", handleInputChange)
    }
}
function syncIcimsCreateLoginProgress(progressTracker, hasSavedPassword, root = document, isVisible = _utils.isVisibleIcimsElement) {
  let progressItems = getIcimsCreateLoginProgress(hasSavedPassword, root, isVisible);
  if (progressItems.length) {
    for (let{ filled: isFilled, ...requiredStatus }of progressItems)
      progressTracker.updateFieldRequiredStatus(requiredStatus),
        isFilled
          ? progressTracker.updateFilledProgress(requiredStatus.label)
          : progressTracker.updateMissedProgress(requiredStatus.label);
    progressTracker.syncProgress()
  }
}
