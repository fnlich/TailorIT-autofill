var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function shouldRunAdpMyJobsComboQuestionAutofill({ doc: doc = document, href: href = window.location.href } = {}) {
  if (doc.querySelector("form#prescreeningForm, #prescreeningForm"))
    return console.debug(
      "[ADP MyJobs][Combo] dynamic-field rescan eligibility",
      { eligible: true, reason: "prescreening-form" }
    ),
      true;
  try {
    let workflowComponent = new URL(href).searchParams.get("workflowComponent")?.trim().toLowerCase(),
      eligible = !!(workflowComponent?.startsWith("prescreen") || "source" === workflowComponent);
    return console.debug(
      "[ADP MyJobs][Combo] dynamic-field rescan eligibility",
      { workflowComponent: workflowComponent, eligible: eligible }
    ),
      eligible
  } catch {
    return console.debug(
      "[ADP MyJobs][Combo] dynamic-field rescan eligibility",
      { eligible: false, reason: "invalid-url" }
    ),
      false
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldRunAdpMyJobsComboQuestionAutofill",
    () => shouldRunAdpMyJobsComboQuestionAutofill
  )
