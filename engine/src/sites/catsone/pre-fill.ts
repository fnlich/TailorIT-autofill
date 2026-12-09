import getTargetOrTimeout from "../../utils/get-target-or-timeout";
const getNormalizedText = element => element.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
export function findCatsoneApplyEntry() {
  return Array.from(document.querySelectorAll("a[href], button")).find(element => {
    if (getNormalizedText(element) !== "apply now" || element.closest("form")) return false;
    if (element.tagName === "BUTTON") return !element.hasAttribute("disabled");
    const url = new URL(element.getAttribute("href"), location.href);
    return url.origin === location.origin && url.pathname === `${location.pathname.replace(/\/$/, "")}/apply` && (!url.searchParams.has("ti_id") || url.searchParams.get("ti_id") === new URL(location.href).searchParams.get("ti_id"));
  });
}
function findApplicationFormField() {
  return document.querySelector('form#application input:not([type="hidden"]), form#application textarea, .form-group input:not([type="hidden"]), .form-group textarea');
}
function findFillManuallyButton() {
  return Array.from(document.querySelectorAll("a, button")).find(element => getNormalizedText(element) === "fill manually");
}
export async function preFillForm() {
  if (findApplicationFormField()) return;
  const applyEntry = findCatsoneApplyEntry() as HTMLElement;
  if (!applyEntry && !findFillManuallyButton()) return;
  if (applyEntry) {
    if (applyEntry.tagName === "A") {
      const applyUrl = new URL(applyEntry.getAttribute("href"), location.href);
      const jrId = new URL(location.href).searchParams.get("ti_id");
      if (jrId && !applyUrl.searchParams.has("ti_id")) {
        applyUrl.searchParams.set("ti_id", jrId);
        applyEntry.setAttribute("href", applyUrl.href);
      }
    }
    applyEntry.click();
  }
  const target = await getTargetOrTimeout(() => findApplicationFormField() || findFillManuallyButton(), () => false, 100);
  if (!target) throw Error("CatsOne application form did not open");
  if (!findApplicationFormField() && (target.click(), !(await getTargetOrTimeout(findApplicationFormField, () => false, 100)))) throw Error("CatsOne manual application form did not open");
}
