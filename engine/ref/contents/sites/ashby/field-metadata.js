var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "annotateAshbyFieldType", () => annotateAshbyFieldType);
var _messaging = require("@plasmohq/messaging"),
  _rulesContract = require("~contents/sites/ashby/rules-contract");
let REQUEST_EVENT = "__ti_ashby_field_metadata_request",
  RESPONSE_EVENT = "__ti_ashby_field_metadata_response",
  FIELD_TYPE_ATTR = "data-ti-ashby-field-type",
  LOCATION_TYPES_ATTR = "data-ti-ashby-location-types",
  isInjected = false;
async function ensureInjected() {
  if (isInjected) return true;
  try {
    let response = await (0, _messaging.sendToBackground)({ name: "injectAshbyFieldMetadata" });
    return isInjected = response?.success === true
  } catch (error) {
    return console.warn("[AshbyFieldMetadata] failed to prepare field detection:", error),
      false
  }
}
async function annotateAshbyFieldType(fieldElement) {
  if ("undefined" == typeof document || "function" != typeof CustomEvent || !await ensureInjected()) return;
  let fieldId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    requestId = `ashby_field_${fieldId}`;
  fieldElement.setAttribute("data-ti-ashby-field-id", fieldId),
    await new Promise(resolve => {
      let cleanup = () => {
          document.removeEventListener(RESPONSE_EVENT, handleResponse),
            fieldElement.removeAttribute("data-ti-ashby-field-id")
        },
        timeoutId = setTimeout(() => {
          cleanup(), resolve()
        }, (0, _rulesContract.fieldMetadata).timeoutMs());
      function handleResponse(event) {
        let detail = event.detail;
        detail?.requestId === requestId
          && (clearTimeout(timeoutId),
            cleanup(),
            detail?.fieldType === (0, _rulesContract.fieldMetadata).locationFieldTypeEnum()
              || detail?.serializationId === (0, _rulesContract.fieldMetadata).locationSerializationIdEnum()
              ? (fieldElement.setAttribute(FIELD_TYPE_ATTR, "location"),
                Array.isArray(detail?.locationTypes)
                  ? fieldElement.setAttribute(LOCATION_TYPES_ATTR, JSON.stringify(detail.locationTypes))
                  : fieldElement.removeAttribute(LOCATION_TYPES_ATTR),
                console.info("[Ashby][GeoLocation] metadata", {
                  fieldPath: fieldElement.closest("[data-field-path]")?.getAttribute("data-field-path"),
                  fieldType: detail?.fieldType,
                  serializationId: detail?.serializationId,
                  locationTypes: detail?.locationTypes
                }))
              : (fieldElement.removeAttribute(FIELD_TYPE_ATTR),
                fieldElement.removeAttribute(LOCATION_TYPES_ATTR)),
            resolve())
      }
      document.addEventListener(RESPONSE_EVENT, handleResponse),
        document.dispatchEvent(new CustomEvent(REQUEST_EVENT, {
          detail: { selector: `[data-ti-ashby-field-id="${fieldId}"]`, requestId: requestId }
        }))
    })
}
