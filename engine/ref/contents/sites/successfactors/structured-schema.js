var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsMissingStructuredSchema",
    () => hasSuccessFactorsMissingStructuredSchema
  ),
  parcelHelpers.export(
    exports,
    "prepareSuccessFactorsStructuredSchema",
    () => prepareSuccessFactorsStructuredSchema
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsStructuredSectionComplete",
    () => isSuccessFactorsStructuredSectionComplete
  );
var _cancellation = require("~contents/methods/cancellation"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums");
let isStructuredFieldType = fieldType => fieldType === _enums.FIELD_TYPE.EDUCATION || fieldType === _enums.FIELD_TYPE.EMPLOYMENT,
  normalizeSectionLabel = label => label.replace(/[*:]/g, "").replace(/\s+/g, " ").trim().toLowerCase(),
  STRUCTURED_INPUT_SELECTOR = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea, select, ui5-date-picker-xweb-calendar-widget',
  ADD_ROW_BUTTON_SELECTOR = '[id$="_addRowBtn"], .addRowButton, [role="button"][title="Add new row"]';
function hasSuccessFactorsMissingStructuredSchema(fields) {
  return fields.some(field => isStructuredFieldType(field.type)
    && !fields.some(otherField => otherField.type === field.type && otherField.options?.length))
}
async function prepareSuccessFactorsStructuredSchema(initialSchema, profile, refreshSchema) {
  let schema = initialSchema,
    initialDocument = document,
    initialHref = document.location.href;
  for (let fieldType of [_enums.FIELD_TYPE.EDUCATION, _enums.FIELD_TYPE.EMPLOYMENT]) {
    let profileEntries = fieldType === _enums.FIELD_TYPE.EDUCATION ? profile?.education : profile?.workExperience;
    if (!Array.isArray(profileEntries) || 0 === profileEntries.length) continue;
    let typeFields = schema.filter(field => field.type === fieldType);
    if (!typeFields.length || typeFields.some(field => field.options?.length)) continue;
    let sectionLabels = new Set(typeFields.map(field => normalizeSectionLabel(field.label)));
    if (1 !== sectionLabels.size) return null;
    let matchingSections = Array.from(document.querySelectorAll(".rcmFormSection"))
      .filter(section => sectionLabels.has(normalizeSectionLabel(section.querySelector(".rcmFormSectionTopBar, h2")?.textContent || "")));
    if (1 !== matchingSections.length) return null;
    let section = matchingSections[0],
      sectionForm = section.closest("form"),
      isContextValid = () => document === initialDocument
        && document.location.href === initialHref
        && section.ownerDocument === initialDocument
        && true === section.isConnected
        && !!sectionForm
        && true === sectionForm.isConnected
        && section.closest("form") === sectionForm;
    if (!isContextValid()) return null;
    let hasSectionInputs = () => !!section.querySelector(STRUCTURED_INPUT_SELECTOR),
      getAddRowButtons = () => Array.from(section.querySelectorAll(ADD_ROW_BUTTON_SELECTOR))
        .filter(button => button.closest(".rcmFormSection") === section
          && true === button.isConnected
          && !button.disabled
          && !button.matches(":disabled")
          && "true" !== button.getAttribute("aria-disabled")
          && (!button.getClientRects || button.getClientRects().length > 0));
    if (!hasSectionInputs() && 0 === section.querySelectorAll(".rcmSectionComponent").length) {
      let isSectionReady = await (0, _observer.waitForCondition)(
        () => !isContextValid() || hasSectionInputs() || getAddRowButtons().length > 0,
        { timeout: 3e3, interval: 50, observeTarget: section }
      );
      if ((0, _cancellation.checkpoint)(),
        !isSectionReady || !isContextValid()) return null;
      if (!hasSectionInputs()) {
        let addRowButtons = getAddRowButtons();
        if (1 !== addRowButtons.length) return null;
        addRowButtons[0].click()
      }
    }
    let inputsRendered = await (0, _observer.waitForCondition)(
      () => !isContextValid() || hasSectionInputs(),
      { timeout: 3e3, interval: 50, observeTarget: section }
    );
    if ((0, _cancellation.checkpoint)(),
      !inputsRendered
        || !isContextValid()
        || (schema = await refreshSchema(),
          (0, _cancellation.checkpoint)(),
          !isContextValid() || !schema.some(field => field.type === fieldType && field.options?.length)))
      return null
  }
  return schema
}
function isSuccessFactorsStructuredSectionComplete(sectionState, expectedRowCount) {
  return !!sectionState
    && expectedRowCount > 0
    && sectionState.rows.length === expectedRowCount
    && sectionState.rows.every(row => row.fields.length > 0 && row.fields.every(field => true !== field.required || "filled" === field.status))
}
