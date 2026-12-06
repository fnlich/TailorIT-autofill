var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractCoverLetterInfo", () => extractCoverLetterInfo),
  parcelHelpers.export(
    exports,
    "resolveFileExtensionFromDisposition",
    () => resolveFileExtensionFromDisposition
  ),
  parcelHelpers.export(exports, "buildCurrentCoverLetterUrl", () => buildCurrentCoverLetterUrl),
  parcelHelpers.export(exports, "extractAgentCoverLetterId", () => extractAgentCoverLetterId),
  parcelHelpers.export(
    exports,
    "buildAgentCoverLetterViewUrl",
    () => buildAgentCoverLetterViewUrl
  ),
  parcelHelpers.export(exports, "convertPdfBlobToWordFile", () => convertPdfBlobToWordFile),
  parcelHelpers.export(
    exports,
    "downloadTailoritCoverLetterPdf",
    () => downloadTailoritCoverLetterPdf
  ),
  parcelHelpers.export(
    exports,
    "shouldUseLegacyAgentCoverLetterDownload",
    () => shouldUseLegacyAgentCoverLetterDownload
  ),
  parcelHelpers.export(exports, "isDocumentErrorContentType", () => isDocumentErrorContentType);
var _envResolver = require("./env-resolver");
function asRecord(value) {
  return !value || "object" != typeof value || Array.isArray(value) ? null : value
}
function extractCoverLetterInfo(payload) {
  let record = asRecord(payload),
    nestedCoverLetter = asRecord(record?.coverLetter),
    coverLetter = nestedCoverLetter ?? record,
    coverLetterId = coverLetter?.coverLetterId,
    coverLetterName = "string" == typeof coverLetter?.coverLetterName
      ? coverLetter.coverLetterName
      : "string" == typeof coverLetter?.name ? coverLetter.name : "",
    markdown = "string" == typeof coverLetter?.markdown ? coverLetter.markdown : "";
  return "string" != typeof coverLetterId || 0 === coverLetterId.length
    ? null
    : {
      coverLetterId: coverLetterId,
      coverLetterName: coverLetterName,
      markdown: markdown
    }
}
function resolveFileExtensionFromDisposition(contentDisposition, fallbackExtension = "pdf") {
  if (!contentDisposition) return fallbackExtension;
  let encodedFilenameMatch = contentDisposition.match(/(?:^|;)\s*filename\*\s*=\s*(?:"([^"]*)"|([^;]*))/i),
    filenameMatch = contentDisposition.match(/(?:^|;)\s*filename\s*=\s*(?:"([^"]*)"|([^;]*))/i),
    filename = (encodedFilenameMatch?.[1] ?? encodedFilenameMatch?.[2])?.trim();
  if (filename) try {
    filename = decodeURIComponent(filename.replace(/^[^']*'[^']*'/, ""))
  } catch {
    filename = undefined
  }
  filename = filename || (filenameMatch?.[1] ?? filenameMatch?.[2])?.trim();
  let extension = filename?.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  return extension || fallbackExtension
}
function buildCurrentCoverLetterUrl(apiDomain, jobId) {
  let searchParams = new URLSearchParams({ jobId: jobId });
  return`${apiDomain}/dd/tailorit/get-cover-letter?${searchParams.toString()}`
}
function normalizeParamName(paramName) {
  return paramName.toLowerCase().replace(/[^a-z0-9]/g, "")
}
function extractAgentCoverLetterId(url) {
  let searchParams = new URL(url).searchParams,
    matchingEntries = [...searchParams.entries()].filter(([paramName]) => "agentcoverletterid" === normalizeParamName(paramName));
  return 1 !== matchingEntries.length ? null : matchingEntries[0][1].trim() || null
}
function buildAgentCoverLetterViewUrl(apiDomain, coverLetterId) {
  let searchParams = new URLSearchParams({ coverLetterId: coverLetterId });
  return`${apiDomain}/dd/agent/cover-letter/view?${searchParams.toString()}`
}
function createPdfFile(pdfBlob, fileName) {
  let pdfFileName = fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName.replace(/\.[^/.]+$/, "")}.pdf`;
  return new File(
    [pdfBlob],
    pdfFileName,
    { type: pdfBlob.type || "application/pdf", lastModified: Date.now() }
  )
}
function buildPdfFormData(pdfBlob, fileName) {
  let formData = new FormData,
    pdfFile = createPdfFile(pdfBlob, fileName);
  return formData.append("file", pdfFile, pdfFile.name), formData
}
async function postPdfFile(url, pdfBlob, fileName) {
  return fetch(url, {
    method: "POST",
    body: buildPdfFormData(pdfBlob, fileName),
    credentials: "include"
  })
}
async function convertPdfBlobToWordFile(pdfBlob, fileName) {
  try {
    let foxitResponse = await postPdfFile(`${_envResolver.API_DOMAIN}/foxit/pdf-to-docx`, pdfBlob, fileName);
    if (foxitResponse.ok
      && !isDocumentErrorContentType(foxitResponse.headers.get("content-type"))
      && (await foxitResponse.clone().blob()).size > 0) return foxitResponse
  } catch (error) {}
  let response = await postPdfFile(`${_envResolver.API_DOMAIN}/dd/resume/pdf-to-doc`, pdfBlob, fileName);
  if (!response.ok
    || isDocumentErrorContentType(response.headers.get("content-type"))
    || !(await response.clone().blob()).size)
    throw Error("Failed to convert pdf to word");
  return response
}
async function downloadTailoritCoverLetterPdf(markdown) {
  let response = await fetch(`${_envResolver.HOST_DOMAIN}/api/cover-letter/tailorit/download`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ markdown: markdown }),
    credentials: "include"
  });
  if (!response.ok) throw Error("Failed to download tailorit cover letter pdf");
  return response
}
function shouldUseLegacyAgentCoverLetterDownload(url) {
  return !!extractAgentCoverLetterId(url)
}
function isDocumentErrorContentType(contentType) {
  let mimeType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  return "text/html" === mimeType
    || "application/xhtml+xml" === mimeType
    || "application/json" === mimeType
    || !!mimeType?.endsWith("+json")
}
