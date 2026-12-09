import { API_DOMAIN } from "./env-resolver";
export const pollingExternalJob = ({
  api,
  checkSuccess,
  checkFailed,
  onSuccess,
  onError
}) => {
  let isFinished = false;
  let isRequesting = false;
  const finish = isSuccess => {
    if (!isFinished) {
      isFinished = true;
      clearInterval(intervalId);
      clearTimeout(timeoutId);
      if (isSuccess) onSuccess();else onError();
    }
  };
  const intervalId = setInterval(async () => {
    if (!isFinished && !isRequesting) {
      isRequesting = true;
      try {
        const status = await api();
        if (isFinished || status === undefined) return;
        if (checkSuccess(status)) finish(true);else if (checkFailed(status)) finish(false);
      } catch {} finally {
        isRequesting = false;
      }
    }
  }, 5000);
  const timeoutId = setTimeout(() => finish(false), 120000);
};
export const fetchImportExternalJobStatus = async jobId => {
  const response = await fetch(`${API_DOMAIN}/dd/import/status?jobId=${jobId}`, {
    method: "GET"
  });
  if (!response.ok) return;
  const responseBody = await response.json();
  return responseBody?.success === false ? undefined : responseBody?.result;
};
export const parsePageMarkdown = async pageRequest => {
  const response = await fetch(`${API_DOMAIN}/dd/autofill/external-job`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(pageRequest)
  });
  if (!response.ok) throw Error(`Failed to parse page: ${response.statusText}`);
  const responseBody = await response.json();
  return responseBody?.success === false ? null : responseBody?.result ?? null;
};
export const importExternalJob = async importRequest => {
  const response = await fetch(`${API_DOMAIN}/dd/import/job`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(importRequest)
  });
  if (!response.ok) throw Error(`Failed to import job: ${response.statusText}`);
  const responseBody = await response.json();
  const jobId = responseBody?.result;
  if (responseBody?.success !== true || typeof jobId !== "string" || !jobId.trim()) throw Error("Failed to import job");
  return jobId;
};
