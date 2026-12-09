import { checkpoint } from "../../fill/methods/cancellation";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { STRUCTURED_INPUT_SELECTOR, ADD_ROW_BUTTON_SELECTOR } from "../../constants/sites/successfactors";
const isStructuredFieldType = fieldType => fieldType === FIELD_TYPE.EDUCATION || fieldType === FIELD_TYPE.EMPLOYMENT;
const normalizeSectionLabel = label => label.replace(/[*:]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
export function hasSuccessFactorsMissingStructuredSchema(fields) {
  return fields.some(field => isStructuredFieldType(field.type) && !fields.some(otherField => otherField.type === field.type && otherField.options?.length));
}
export async function prepareSuccessFactorsStructuredSchema(initialSchema, profile, refreshSchema) {
  let schema = initialSchema;
  const initialDocument = document;
  const initialHref = document.location.href;
  for (const fieldType of [FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT]) {
    const profileEntries = fieldType === FIELD_TYPE.EDUCATION ? profile?.education : profile?.workExperience;
    if (!Array.isArray(profileEntries) || profileEntries.length === 0) continue;
    const typeFields = schema.filter(field => field.type === fieldType);
    if (!typeFields.length || typeFields.some(field => field.options?.length)) continue;
    const sectionLabels = new Set(typeFields.map(field => normalizeSectionLabel(field.label)));
    if (sectionLabels.size !== 1) return null;
    const matchingSections = Array.from(document.querySelectorAll(".rcmFormSection")).filter(section => sectionLabels.has(normalizeSectionLabel(section.querySelector(".rcmFormSectionTopBar, h2")?.textContent || "")));
    if (matchingSections.length !== 1) return null;
    const section = matchingSections[0];
    const sectionForm = section.closest("form");
    const isContextValid = () => document === initialDocument && document.location.href === initialHref && section.ownerDocument === initialDocument && section.isConnected === true && !!sectionForm && sectionForm.isConnected === true && section.closest("form") === sectionForm;
    if (!isContextValid()) return null;
    const hasSectionInputs = () => !!section.querySelector(STRUCTURED_INPUT_SELECTOR);
    const getAddRowButtons = () => Array.from(section.querySelectorAll<HTMLButtonElement>(ADD_ROW_BUTTON_SELECTOR)).filter(button => button.closest(".rcmFormSection") === section && button.isConnected === true && !button.disabled && !button.matches(":disabled") && button.getAttribute("aria-disabled") !== "true" && (!button.getClientRects || button.getClientRects().length > 0));
    if (!hasSectionInputs() && section.querySelectorAll(".rcmSectionComponent").length === 0) {
      const isSectionReady = await waitForCondition(() => !isContextValid() || hasSectionInputs() || getAddRowButtons().length > 0, {
        timeout: 3000,
        interval: 50,
        observeTarget: section
      });
      checkpoint();
      if (!isSectionReady || !isContextValid()) return null;
      if (!hasSectionInputs()) {
        const addRowButtons = getAddRowButtons();
        if (addRowButtons.length !== 1) return null;
        (addRowButtons[0] as HTMLElement).click();
      }
    }
    const inputsRendered = await waitForCondition(() => !isContextValid() || hasSectionInputs(), {
      timeout: 3000,
      interval: 50,
      observeTarget: section
    });
    checkpoint();
    if (!inputsRendered || !isContextValid() || (schema = await refreshSchema(), checkpoint(), !isContextValid() || !schema.some(field => field.type === fieldType && field.options?.length))) return null;
  }
  return schema;
}
export function isSuccessFactorsStructuredSectionComplete(sectionState, expectedRowCount) {
  return !!sectionState && expectedRowCount > 0 && sectionState.rows.length === expectedRowCount && sectionState.rows.every(row => row.fields.length > 0 && row.fields.every(field => field.required !== true || field.status === "filled"));
}
