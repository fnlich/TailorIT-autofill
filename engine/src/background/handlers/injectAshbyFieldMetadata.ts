function ashbyFieldMetadataInMainWorld() {
  if (!window.__ti_ashby_field_metadata_injected) {
    window.__ti_ashby_field_metadata_injected = true;
    document.addEventListener("__ti_ashby_field_metadata_request", (event: CustomEvent) => {
      const detail = event.detail ?? {};
      const response: Record<string, any> = {
        requestId: detail.requestId,
        fieldType: "",
        serializationId: "",
        locationTypes: []
      };
      try {
        const fieldElement = document.querySelector(String(detail.selector ?? ""));
        const field = fieldElement ? function (element) {
          const fiberKey = Object.keys(element).find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
          if (!fiberKey) return null;
          let fiber = element[fiberKey];
          for (let depth = 0; fiber && depth < 50; depth++, fiber = fiber.return) for (const props of [fiber.memoizedProps, fiber.pendingProps, fiber.props, fiber.stateNode?.props]) {
            const candidateField = props?.field ?? props?.fieldEntry?.field;
            if (candidateField && typeof candidateField === "object") return candidateField;
          }
          return null;
        }(fieldElement) : null;
        response.fieldType = typeof field?.type === "string" ? field.type : "";
        response.serializationId = typeof field?.__autoSerializationID === "string" ? field.__autoSerializationID : "";
        response.locationTypes = Array.isArray(field?.locationTypes) ? field.locationTypes.filter(locationType => typeof locationType === "string") : [];
      } catch (error) {
        response.error = String(error);
      }
      document.dispatchEvent(new CustomEvent("__ti_ashby_field_metadata_response", {
        detail: response
      }));
    });
  }
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const frameId = req.sender?.frameId ?? 0;
    await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: ashbyFieldMetadataInMainWorld,
      world: "MAIN"
    });
    res.send({
      success: true
    });
  } catch (error) {
    console.error("[AshbyFieldMetadata] failed to inject script:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
