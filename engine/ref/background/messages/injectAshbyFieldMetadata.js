function ashbyFieldMetadataInMainWorld() {
  window.__ti_ashby_field_metadata_injected
    || (window.__ti_ashby_field_metadata_injected = true,
      document.addEventListener("__ti_ashby_field_metadata_request", event => {
        let detail = event.detail ?? {},
          response = {
            requestId: detail.requestId,
            fieldType: "",
            serializationId: "",
            locationTypes: []
          };
        try {
          let fieldElement = document.querySelector(String(detail.selector ?? "")),
            field = fieldElement
              ? function (element) {
                let fiberKey = Object.keys(element)
                  .find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
                if (!fiberKey) return null;
                let fiber = element[fiberKey];
                for (let depth = 0; fiber && depth < 50; depth++, fiber = fiber.return)
                  for (let props of [fiber.memoizedProps, fiber.pendingProps, fiber.props, fiber.stateNode?.props]) {
                    let candidateField = props?.field ?? props?.fieldEntry?.field;
                    if (candidateField && "object" == typeof candidateField) return candidateField
                  }
                return null
              }(fieldElement)
              : null;
          response.fieldType = "string" == typeof field?.type ? field.type : "",
            response.serializationId = "string" == typeof field?.__autoSerializationID ? field.__autoSerializationID : "",
            response.locationTypes = Array.isArray(field?.locationTypes) ? field.locationTypes.filter(locationType => "string" == typeof locationType) : []
        } catch (error) {
          response.error = String(error)
        }
        document.dispatchEvent(new CustomEvent("__ti_ashby_field_metadata_response", { detail: response }))
      }))
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      frameId = req.sender?.frameId ?? 0;
    await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: ashbyFieldMetadataInMainWorld,
      world: "MAIN"
    }),
      res.send({ success: true })
  } catch (error) {
    console.error("[AshbyFieldMetadata] failed to inject script:", error),
      res.send({ success: false })
  }
};
exports.default = _default
