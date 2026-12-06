var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getAvaturePasswordFields(root = document) {
  return Array
    .from(root.querySelectorAll('.fieldSpec input[type="password"]'))
    .filter(input => !input.disabled && input.getClientRects().length > 0 && "hidden" !== getComputedStyle(input).visibility)
    .flatMap(input => {
      let labelElement = input.labels?.[0],
        label = labelElement?.textContent?.replace(/\*/g, "").replace(/\s+/g, " ").trim();
      return label
        ? [
          {
            label: label,
            required: input.required || "true" === input.getAttribute("aria-required"),
            input: input,
            labelElement: labelElement
          }
        ]
        : []
    })
}
async function fillAvaturePasswordFields(getCredentials, fillInput, root = document) {
  if (!getAvaturePasswordFields(root).some(field => !field.input.readOnly)) return;
  let credentials = await getCredentials().catch(() => null),
    password = credentials?.password;
  if (password) for (let{ input: input }of getAvaturePasswordFields(root))
    input.readOnly || input.value === password || await fillInput(input, password)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAvaturePasswordFields", () => getAvaturePasswordFields),
  parcelHelpers.export(exports, "fillAvaturePasswordFields", () => fillAvaturePasswordFields)
