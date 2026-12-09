export function getAvaturePasswordFields(root = document) {
  return Array.from(root.querySelectorAll<HTMLInputElement>('.fieldSpec input[type="password"]')).filter(input => !input.disabled && input.getClientRects().length > 0 && getComputedStyle(input).visibility !== "hidden").flatMap(input => {
    const labelElement = input.labels?.[0];
    const label = labelElement?.textContent?.replace(/\*/g, "").replace(/\s+/g, " ").trim();
    return label ? [{
      label,
      required: input.required || input.getAttribute("aria-required") === "true",
      input,
      labelElement
    }] : [];
  });
}
export async function fillAvaturePasswordFields(getCredentials, fillInput, root = document) {
  if (!getAvaturePasswordFields(root).some(field => !(field.input as HTMLInputElement).readOnly)) return;
  const credentials = await getCredentials().catch(() => null);
  const password = credentials?.password;
  if (password) for (const {
    input
  } of getAvaturePasswordFields(root)) if (!((input as HTMLInputElement).readOnly || (input as HTMLInputElement).value === password)) await fillInput(input, password);
}
