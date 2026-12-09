import { JOBCREDITS_PATH } from "../../constants/sites/jobcredits";
export { JOBCREDITS_PATH };
export function isJobCreditsQuestionnaire(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && ["www.jobcredits.com", "jobcredits.com"].includes(parsedUrl.hostname) && new RegExp(JOBCREDITS_PATH).test(parsedUrl.pathname);
  } catch {
    return false;
  }
}
