import { sendToBackground } from "../../platform/messaging";
import { fieldMetadata } from "./rules-contract";
import { REQUEST_EVENT, RESPONSE_EVENT, FIELD_TYPE_ATTR, LOCATION_TYPES_ATTR } from "../../constants/sites/ashby";
let isInjected = false;
async function ensureInjected() {
  if (isInjected) return true;
  try {
    const response = await sendToBackground({
      name: "injectAshbyFieldMetadata"
    });
    return isInjected = response?.success === true;
  } catch (error) {
    console.warn("[AshbyFieldMetadata] failed to prepare field detection:", error);
    return false;
  }
}
export async function annotateAshbyFieldType(fieldElement) {
  if (typeof document === "undefined" || typeof CustomEvent !== "function" || !(await ensureInjected())) return;
  const fieldId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const requestId = `ashby_field_${fieldId}`;
  fieldElement.setAttribute("data-ti-ashby-field-id", fieldId);
  await new Promise(resolve => {
    const cleanup = () => {
      document.removeEventListener(RESPONSE_EVENT, handleResponse);
      fieldElement.removeAttribute("data-ti-ashby-field-id");
    };
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve();
    }, fieldMetadata.timeoutMs());
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        clearTimeout(timeoutId);
        cleanup();
        if (detail?.fieldType === fieldMetadata.locationFieldTypeEnum() || detail?.serializationId === fieldMetadata.locationSerializationIdEnum()) {
          fieldElement.setAttribute(FIELD_TYPE_ATTR, "location");
          if (Array.isArray(detail?.locationTypes)) fieldElement.setAttribute(LOCATION_TYPES_ATTR, JSON.stringify(detail.locationTypes));else fieldElement.removeAttribute(LOCATION_TYPES_ATTR);
          console.info("[Ashby][GeoLocation] metadata", {
            fieldPath: fieldElement.closest("[data-field-path]")?.getAttribute("data-field-path"),
            fieldType: detail?.fieldType,
            serializationId: detail?.serializationId,
            locationTypes: detail?.locationTypes
          });
        } else {
          fieldElement.removeAttribute(FIELD_TYPE_ATTR);
          fieldElement.removeAttribute(LOCATION_TYPES_ATTR);
        }
        resolve();
      }
    }
    document.addEventListener(RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(REQUEST_EVENT, {
      detail: {
        selector: `[data-ti-ashby-field-id="${fieldId}"]`,
        requestId
      }
    }));
  });
}
