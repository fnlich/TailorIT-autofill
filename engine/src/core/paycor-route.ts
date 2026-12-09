import { PAYCOR_HOST, PAYCOR_JOB_URL_REGEX } from "../constants/core";
export { PAYCOR_HOST };
export { PAYCOR_JOB_URL_REGEX };
export function isPaycorJobUrl(url) {
  try {
    const parsedUrl = typeof url === "string" ? new URL(url) : url;
    return parsedUrl.protocol === "https:" && parsedUrl.hostname === PAYCOR_HOST && !parsedUrl.username && !parsedUrl.password && !parsedUrl.port && /^\/career\/(?:JobIntroduction|SubmitResume|SubmitQuestionnaire|SubmitVevraaForm)\.action$/.test(parsedUrl.pathname) && ["clientId", "id"].every(paramName => {
      const paramValues = parsedUrl.searchParams.getAll(paramName);
      return paramValues.length === 1 && /^[A-Za-z0-9_-]+$/.test(paramValues[0]);
    });
  } catch {
    return false;
  }
}
