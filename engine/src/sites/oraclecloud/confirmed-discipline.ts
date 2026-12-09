import { sendToBackground } from "../../platform/messaging";
import { checkpoint } from "../../fill/methods/cancellation";
import { fillSelectField, saveEducation } from "./operations";
export async function repairOracleConfirmedDisciplines() {
  if (!document.querySelector(".apply-flow-block--work-and-education-timeline")) return;
  const startUrl = location.href;
  for (let attempt = 0; attempt <= 20; attempt++) {
    checkpoint();
    const prepareResponse = await sendToBackground({
      name: "repairOracleConfirmedDiscipline",
      body: {
        url: startUrl,
        mode: "prepare"
      }
    });
    if (!prepareResponse?.applicable) return;
    if (!prepareResponse.verified || location.href !== startUrl) throw Error("Oracle confirmed discipline record could not be verified");
    if (prepareResponse.complete) return;
    if (!Number.isInteger(prepareResponse.row) || typeof prepareResponse.category !== "string") throw Error("Oracle confirmed discipline target missing");
    let educationLevelInputs = [];
    for (let waitAttempt = 0; waitAttempt < 30; waitAttempt++) {
      checkpoint();
      if (location.href !== startUrl) throw Error("Oracle confirmed discipline route changed");
      if ((educationLevelInputs = Array.from(document.querySelectorAll<HTMLInputElement>('timeline-form-inline input[role="combobox"]')).filter(input => input.isConnected && input.checkVisibility?.() !== false && (input.name === "educationLevel" || input.id === "educationLevel"))).length) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (educationLevelInputs.length !== 1 || !(await fillSelectField(educationLevelInputs[0], prepareResponse.category, "Education Level"))) throw Error("Oracle confirmed discipline selection unavailable");
    checkpoint();
    const verifyResponse = await sendToBackground({
      name: "repairOracleConfirmedDiscipline",
      body: {
        url: startUrl,
        mode: "verify",
        row: prepareResponse.row
      }
    });
    if (!verifyResponse?.verified || location.href !== startUrl) throw Error("Oracle confirmed discipline changed other record fields");
    if (!(await saveEducation())) throw Error("Oracle confirmed discipline Save could not be verified");
    console.debug("[OracleCloud][Flow] education:confirmed-discipline", {
      row: prepareResponse.row,
      saved: true
    });
  }
  throw Error("Oracle confirmed discipline repair did not settle");
}
