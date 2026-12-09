import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { normalizeIcimsWhitespace, isVisibleIcimsElement } from "./utils";
import { CREATE_LOGIN_HEADING, CREATE_LOGIN_GROUP_SELECTOR, CANDIDATE_SUBHEADER_SELECTOR, BASIC_PROFILE_TITLE_SELECTOR, CREDENTIAL_FIELD_IDS, CREDENTIAL_ROLES, ROLE_LABELS } from "../../constants/sites/icims";
function hasCreateLoginHeading(group) {
  return Array.from(group.children).some(child => {
    const headingText = normalizeIcimsWhitespace(child.textContent).toLowerCase();
    return typeof child.matches === "function" && (!!child.matches(BASIC_PROFILE_TITLE_SELECTOR) && headingText === "create your profile" || child.matches(CANDIDATE_SUBHEADER_SELECTOR) && (headingText === CREATE_LOGIN_HEADING || headingText.startsWith(`${CREATE_LOGIN_HEADING} `)));
  });
}
function findUniqueElementById(root, elementId) {
  const matches = root.querySelectorAll(`[id="${elementId}"]`);
  return matches.length === 1 ? matches[0] : null;
}
function isValueField(element) {
  if (!element || typeof element !== "object") return false;
  const candidate = element;
  return typeof candidate.value === "string" && typeof candidate.disabled === "boolean";
}
export function findIcimsCreateLoginFields(root = document, isVisible = isVisibleIcimsElement) {
  const groups = Array.from(root.querySelectorAll(CREATE_LOGIN_GROUP_SELECTOR));
  const credentialFields: Record<string, any> = {};
  for (const role of CREDENTIAL_ROLES) {
    const field = findUniqueElementById(root, CREDENTIAL_FIELD_IDS[role]);
    if (isValueField(field)) credentialFields[role] = field;
  }
  const containsPasswordFields = group => [credentialFields.password, credentialFields.confirmPassword].every(passwordField => passwordField?.type === "password" && group.contains(passwordField));
  const visibleGroups = groups.filter(group => isVisible(group));
  const passwordGroups = visibleGroups.filter(containsPasswordFields);
  const candidateGroups = passwordGroups.length ? passwordGroups : visibleGroups.filter(hasCreateLoginHeading);
  const innermostGroups = candidateGroups.filter(group => !candidateGroups.some(otherGroup => otherGroup !== group && group.contains(otherGroup)));
  if (innermostGroups.length !== 1) return {
    group: null,
    fields: {}
  };
  const loginGroup = innermostGroups[0];
  const groupFields = {};
  for (const role of CREDENTIAL_ROLES) {
    const field = credentialFields[role];
    if (field && loginGroup.contains(field)) groupFields[role] = field;
  }
  return {
    group: loginGroup,
    fields: groupFields
  };
}
export async function loadIcimsCreateLoginCredentials(profile, getSignupInformation = getWorkdaySignupInformation) {
  const signupInfo = await getSignupInformation().catch(() => null);
  return {
    registrationEmail: resolveSignupRegistrationEmail(profile),
    password: signupInfo?.password ?? ""
  };
}
export async function fillIcimsCreateLoginCredentials({
  root = document,
  registrationEmail,
  password,
  overwritePassword = false,
  isVisible = isVisibleIcimsElement,
  writeValue = fillDefaultInputField
}) {
  const {
    group,
    fields
  } = findIcimsCreateLoginFields(root, isVisible);
  const result = {
    foundSection: group !== null,
    foundRoles: [],
    filledRoles: [],
    skippedExistingRoles: [],
    rejectedRoles: []
  };
  if (!group) return result;
  for (const role of CREDENTIAL_ROLES) {
    const field = fields[role];
    if (!field) continue;
    result.foundRoles.push(role);
    const desiredValue = role === "login" ? registrationEmail.trim() : password;
    const shouldWriteRegistrationEmail = role === "login" && !!desiredValue && field.value !== desiredValue;
    const shouldOverwritePassword = role !== "login" && overwritePassword && !!password;
    const isWritable = !field.disabled && !field.readOnly && isVisible(field);
    if (role === "login") console.info(`[IcimsCreateLogin] ${JSON.stringify({
      reason: "registration-email-policy",
      hasRegistrationEmail: !!registrationEmail.trim(),
      hasExistingValue: !!field.value.trim(),
      existingMatchesRegistration: field.value === registrationEmail.trim(),
      action: isWritable ? shouldWriteRegistrationEmail ? "write-registration-email" : "preserve-existing" : "skip-unwritable"
    })}`);
    if (isWritable) {
      if (field.value.trim() && !shouldWriteRegistrationEmail && !shouldOverwritePassword) {
        result.skippedExistingRoles.push(role);
        continue;
      }
      if ((role !== "confirmPassword" || (fields as any).password && (fields as any).password.value === password) && desiredValue) {
        try {
          await writeValue(field, desiredValue);
        } catch {
          result.rejectedRoles.push(role);
          continue;
        }
        if (field.value === desiredValue) result.filledRoles.push(role);else result.rejectedRoles.push(role);
      }
    }
  }
  return result;
}
export function excludeIcimsCreateLoginCredentialRules(rules, root = document, isVisible = isVisibleIcimsElement) {
  const {
    group,
    fields
  } = findIcimsCreateLoginFields(root, isVisible);
  if (!group) return rules;
  const credentialInputs = new Set(Object.values(fields));
  const excludeRules = ruleList => ruleList.flatMap(rule => {
    if (credentialInputs.has(rule.$input)) return [];
    if (rule.type !== FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    const remainingChildren = excludeRules(rule.children);
    return remainingChildren.length > 0 ? [{
      ...rule,
      children: remainingChildren
    }] : [];
  });
  return excludeRules(rules);
}
export function getIcimsCreateLoginProgress(hasSavedPassword, root = document, isVisible = isVisibleIcimsElement) {
  const {
    group,
    fields
  } = findIcimsCreateLoginFields(root, isVisible);
  if (!group) return [];
  return CREDENTIAL_ROLES.flatMap(role => {
    const field = fields[role];
    if (!field || field.disabled || !isVisible(field)) return [];
    const isFilled = !!field.value.trim() && (role !== "confirmPassword" || field.value === (fields as any).password?.value);
    return [{
      label: ROLE_LABELS[role],
      required: true,
      type: "text",
      options: [],
      filled: isFilled,
      metadata: {
        localCredential: {
          setupRequired: role !== "login" && !isFilled && !hasSavedPassword
        }
      }
    }];
  });
}
export function watchIcimsCreateLoginProgress({
  hasSavedPassword,
  readCredentials,
  publish,
  storageChanges,
  eventTarget,
  fill = fillIcimsCreateLoginCredentials,
  credentialsChangedEvent,
  isCredentialInput = input => ["PersonProfileFields.Password", "PersonProfileFields.Password_Confirm", "PersonProfileFields.Login"].includes(input.id)
}: Record<string, any>) {
  let isActive = true;
  let refillQueue = Promise.resolve();
  const publishProgress = () => {
    if (isActive) publish(hasSavedPassword);
  };
  const handleStorageChange = (changes, areaName) => {
    if (areaName === "local" && "WORKDAY_SIGNUP_INFORMATION" in changes) refillQueue = refillQueue.then(async () => {
      if (!isActive) return;
      const credentials = await readCredentials();
      if (isActive) {
        hasSavedPassword = !!credentials.password;
        await fill(credentials);
        publishProgress();
      }
    }).catch(publishProgress);
  };
  const handleInputChange = event => {
    const target = event.target;
    if (target && isCredentialInput(target)) publishProgress();
  };
  const handleCredentialsChanged = () => handleStorageChange({
    WORKDAY_SIGNUP_INFORMATION: true
  }, "local");
  if (credentialsChangedEvent) eventTarget.addEventListener(credentialsChangedEvent, handleCredentialsChanged);
  storageChanges.addListener(handleStorageChange);
  eventTarget.addEventListener("input", handleInputChange);
  eventTarget.addEventListener("change", handleInputChange);
  publishProgress();
  return () => {
    isActive = false;
    if (credentialsChangedEvent) eventTarget.removeEventListener(credentialsChangedEvent, handleCredentialsChanged);
    storageChanges.removeListener(handleStorageChange);
    eventTarget.removeEventListener("input", handleInputChange);
    eventTarget.removeEventListener("change", handleInputChange);
  };
}
export function syncIcimsCreateLoginProgress(progressTracker, hasSavedPassword, root = document, isVisible = isVisibleIcimsElement) {
  const progressItems = getIcimsCreateLoginProgress(hasSavedPassword, root, isVisible);
  if (progressItems.length) {
    for (const {
      filled: isFilled,
      ...requiredStatus
    } of progressItems) {
      progressTracker.updateFieldRequiredStatus(requiredStatus);
      if (isFilled) progressTracker.updateFilledProgress(requiredStatus.label);else progressTracker.updateMissedProgress(requiredStatus.label);
    }
    progressTracker.syncProgress();
  }
}
