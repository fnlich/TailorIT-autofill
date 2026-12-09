import { API_DOMAIN, HOST_DOMAIN } from "./env-resolver";
function asRecord(value) {
  return !value || typeof value !== "object" || Array.isArray(value) ? null : value;
}
export function extractCoverLetterInfo(payload) {
  const record = asRecord(payload);
  const nestedCoverLetter = asRecord(record?.coverLetter);
  const coverLetter = nestedCoverLetter ?? record;
  const coverLetterId = coverLetter?.coverLetterId;
  const coverLetterName = typeof coverLetter?.coverLetterName === "string" ? coverLetter.coverLetterName : typeof coverLetter?.name === "string" ? coverLetter.name : "";
  const markdown = typeof coverLetter?.markdown === "string" ? coverLetter.markdown : "";
  return typeof coverLetterId !== "string" || coverLetterId.length === 0 ? null : {
    coverLetterId,
    coverLetterName,
    markdown
  };
}
export function resolveFileExtensionFromDisposition(contentDisposition, fallbackExtension = "pdf") {
  if (!contentDisposition) return fallbackExtension;
  const encodedFilenameMatch = contentDisposition.match(/(?:^|;)\s*filename\*\s*=\s*(?:"([^"]*)"|([^;]*))/i);
  const filenameMatch = contentDisposition.match(/(?:^|;)\s*filename\s*=\s*(?:"([^"]*)"|([^;]*))/i);
  let filename = (encodedFilenameMatch?.[1] ?? encodedFilenameMatch?.[2])?.trim();
  if (filename) try {
    filename = decodeURIComponent(filename.replace(/^[^']*'[^']*'/, ""));
  } catch {
    filename = undefined;
  }
  filename = filename || (filenameMatch?.[1] ?? filenameMatch?.[2])?.trim();
  const extension = filename?.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  return extension || fallbackExtension;
}
export function buildCurrentCoverLetterUrl(apiDomain, jobId) {
  const searchParams = new URLSearchParams({
    jobId
  });
  return `${apiDomain}/dd/tailorit/get-cover-letter?${searchParams.toString()}`;
}
function normalizeParamName(paramName) {
  return paramName.toLowerCase().replace(/[^a-z0-9]/g, "");
}
export function extractAgentCoverLetterId(url) {
  const searchParams = new URL(url).searchParams;
  const matchingEntries = [...searchParams.entries()].filter(([paramName]) => normalizeParamName(paramName) === "agentcoverletterid");
  return matchingEntries.length !== 1 ? null : matchingEntries[0][1].trim() || null;
}
export function buildAgentCoverLetterViewUrl(apiDomain, coverLetterId) {
  const searchParams = new URLSearchParams({
    coverLetterId
  });
  return `${apiDomain}/dd/agent/cover-letter/view?${searchParams.toString()}`;
}
function createPdfFile(pdfBlob, fileName) {
  const pdfFileName = fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName.replace(/\.[^/.]+$/, "")}.pdf`;
  return new File([pdfBlob], pdfFileName, {
    type: pdfBlob.type || "application/pdf",
    lastModified: Date.now()
  });
}
function buildPdfFormData(pdfBlob, fileName) {
  const formData = new FormData();
  const pdfFile = createPdfFile(pdfBlob, fileName);
  formData.append("file", pdfFile, pdfFile.name);
  return formData;
}
async function postPdfFile(url, pdfBlob, fileName) {
  return fetch(url, {
    method: "POST",
    body: buildPdfFormData(pdfBlob, fileName),
    credentials: "include"
  });
}
export async function convertPdfBlobToWordFile(pdfBlob, fileName) {
  try {
    const foxitResponse = await postPdfFile(`${API_DOMAIN}/foxit/pdf-to-docx`, pdfBlob, fileName);
    if (foxitResponse.ok && !isDocumentErrorContentType(foxitResponse.headers.get("content-type")) && (await foxitResponse.clone().blob()).size > 0) return foxitResponse;
  } catch (error) {}
  const response = await postPdfFile(`${API_DOMAIN}/dd/resume/pdf-to-doc`, pdfBlob, fileName);
  if (!response.ok || isDocumentErrorContentType(response.headers.get("content-type")) || !(await response.clone().blob()).size) throw Error("Failed to convert pdf to word");
  return response;
}
export async function downloadTailoritCoverLetterPdf(markdown) {
  const response = await fetch(`${HOST_DOMAIN}/api/cover-letter/tailorit/download`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      markdown
    }),
    credentials: "include"
  });
  if (!response.ok) throw Error("Failed to download tailorit cover letter pdf");
  return response;
}
export function shouldUseLegacyAgentCoverLetterDownload(url) {
  return !!extractAgentCoverLetterId(url);
}
export function isDocumentErrorContentType(contentType) {
  const mimeType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  return mimeType === "text/html" || mimeType === "application/xhtml+xml" || mimeType === "application/json" || !!mimeType?.endsWith("+json");
}
