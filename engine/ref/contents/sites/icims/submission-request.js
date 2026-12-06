var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "prepareIcimsNavigationSubmission",
    () => prepareIcimsNavigationSubmission
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_SUBMIT_LEAF_READY_EVENT",
    () => ICIMS_SUBMIT_LEAF_READY_EVENT
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_SUBMIT_LEAF_CLICK_EVENT",
    () => ICIMS_SUBMIT_LEAF_CLICK_EVENT
  ),
  parcelHelpers.export(
    exports,
    "bindIcimsSubmissionRequests",
    () => bindIcimsSubmissionRequests
  ),
  parcelHelpers.export(
    exports,
    "createIcimsSubmitRequestHandler",
    () => createIcimsSubmitRequestHandler
  ),
  parcelHelpers.export(
    exports,
    "createIcimsLeafSubmitRequestHandler",
    () => createIcimsLeafSubmitRequestHandler
  );
var _icimsSubmitRequest = require("~core/icims-submit-request"),
  _finalSubmission = require("./final-submission");
let ICIMS_SUBMIT_REQUEST_TTL_MS = 5e3;
async function prepareIcimsNavigationSubmission(doc, prepareSubmission, saveContinuation) {
  if (!await prepareSubmission())
    return console.warn('[IcimsSubmit] {"reason":"submission-preparation-failed"}'),
      false;
  let navigationAction = (0, _finalSubmission.getIcimsNavigationAction)(doc);
  return navigationAction?.type !== "submit"
    || !!navigationAction.final
    || await saveContinuation() !== false
    || (console.warn('[IcimsSubmit] {"reason":"continuation-save-failed"}'),
      false)
}
let ICIMS_SUBMIT_LEAF_READY_EVENT = "tailorit:icims:submit-leaf-ready",
  ICIMS_SUBMIT_LEAF_CLICK_EVENT = "tailorit:icims:submit-leaf-click",
  boundDocuments = new WeakSet;
function bindIcimsSubmissionRequests(doc, runtime, prepareSubmission, leafSubmitClient) {
  boundDocuments.has(doc)
    || (boundDocuments.add(doc),
      runtime.onMessage.addListener(createIcimsSubmitRequestHandler(
        doc,
        runtime.id,
        prepareSubmission,
        Date.now,
        leafSubmitClient
      )),
      runtime.onMessage.addListener(createIcimsLeafSubmitRequestHandler(doc, runtime.id)))
}
function createIcimsSubmitRequestHandler(doc, extensionId, prepareSubmission, now = Date.now, leafSubmitClient) {
  let requestExpirations = new Map,
    isSubmitting = false,
    cancelLeafSubmit = async() => {
      try {
        await leafSubmitClient?.cancel(doc)
      } catch {}
    };
  return (message, sender, sendResponse) => {
    if (message?.type === _finalSubmission.ICIMS_SUBMIT_REQUEST_EVENT)
      return (async() => {
        let request = message.data, currentTime = now();
        for (let[requestId, expiresAt]of requestExpirations)
          expiresAt < currentTime && requestExpirations.delete(requestId);
        if (!extensionId
          || sender.id !== extensionId
          || undefined !== sender.tab
          || request?.fromAgent !== false
          || "string" != typeof request?.requestId
          || !/^[A-Za-z0-9_-]{8,128}$/.test(request.requestId)
          || !Number.isFinite(request?.requestedAt)
          || request.requestedAt > currentTime
          || currentTime - request.requestedAt > ICIMS_SUBMIT_REQUEST_TTL_MS
          || "string" != typeof request?.applicationUrl
          || request.applicationUrl !== doc.defaultView?.location.href
          || !(0, _finalSubmission.getIcimsJobRoute)(request.applicationUrl)
          || requestExpirations.has(request.requestId)
          || isSubmitting) {
          sendResponse({ success: false, reason: "invalid-request" });
          return
        }
        requestExpirations.set(request.requestId, currentTime + ICIMS_SUBMIT_REQUEST_TTL_MS);
        let navigationAction = (0, _finalSubmission.getIcimsNavigationAction)(doc),
          submitButton = navigationAction?.element ?? (0, _finalSubmission.findIcimsFinalSubmitButton)(doc),
          leafFrame = submitButton ? null : navigationAction?.frame ?? (0, _finalSubmission.findIcimsPacketLeafFrame)(doc),
          leafFrameSrc = leafFrame?.src;
        if (navigationAction?.type !== "submit" || !submitButton && (!leafFrame || !leafSubmitClient)) {
          sendResponse({ success: false, reason: "not-final" });
          return
        }
        isSubmitting = true;
        try {
          let ticket;
          if (leafFrame && leafSubmitClient) {
            let prepareResult = await leafSubmitClient.prepare({
              requestId: request.requestId,
              requestedAt: request.requestedAt,
              applicationUrl: request.applicationUrl,
              leafUrl: leafFrame.src
            });
            if (ticket = prepareResult.ticket,
              !prepareResult.success
                || !ticket
                || ticket.requestId !== request.requestId
                || ticket.requestedAt !== request.requestedAt
                || !(0, _icimsSubmitRequest.isIcimsPacketTicketForFrame)(
                  request.applicationUrl,
                  leafFrame.src,
                  ticket,
                  now()
                )) {
              sendResponse({
                success: false,
                reason: "string" == typeof prepareResult.reason && /^[a-z_-]{1,64}$/.test(prepareResult.reason)
                  ? prepareResult.reason
                  : "leaf-not-ready"
              });
              return
            }
          }
          if (!await prepareSubmission(doc, ticket)) {
            sendResponse({ success: false, reason: "prepare-failed" });
            return
          }
          if (now() - request.requestedAt > ICIMS_SUBMIT_REQUEST_TTL_MS
            || doc.defaultView?.location.href !== request.applicationUrl
            || _finalSubmission.getIcimsNavigationAction(doc)?.type !== "submit"
            || (submitButton
              ? (_finalSubmission.getIcimsNavigationAction(doc)?.element ?? (0, _finalSubmission.findIcimsFinalSubmitButton)(doc)) !== submitButton
              : (_finalSubmission.getIcimsNavigationAction(doc)?.frame ?? (0, _finalSubmission.findIcimsPacketLeafFrame)(doc)) !== leafFrame
                || leafFrame?.src !== leafFrameSrc)) {
            await cancelLeafSubmit(),
              sendResponse({ success: false, reason: "page-changed" });
            return
          }
          if (submitButton) submitButton.click();
          else if (!ticket || !leafSubmitClient || !(await leafSubmitClient.click(ticket)).success) {
            await cancelLeafSubmit(),
              sendResponse({ success: false, reason: "leaf-submit-failed" });
            return
          }
          sendResponse({ success: true })
        } catch {
          await cancelLeafSubmit(),
            sendResponse({ success: false, reason: "submit-failed" })
        } finally {
          isSubmitting = false
        }
      })(),
        true
  }
}
function createIcimsLeafSubmitRequestHandler(doc, extensionId, now = Date.now) {
  let pendingTicket = null, ticketExpirations = new Map;
  return (message, sender, sendResponse) => {
    if (![ICIMS_SUBMIT_LEAF_READY_EVENT, ICIMS_SUBMIT_LEAF_CLICK_EVENT].includes(message?.type)) return;
    let request = message.data, currentTime = now();
    for (let[ticketKey, expiresAt]of ticketExpirations)
      expiresAt < currentTime && ticketExpirations.delete(ticketKey);
    let isValidRequest = extensionId
        && sender.id === extensionId
        && undefined === sender.tab
        && "string" == typeof request?.requestId
        && /^[A-Za-z0-9_-]{8,128}$/.test(request.requestId)
        && "string" == typeof request?.token
        && /^[A-Za-z0-9_-]{16,128}$/.test(request.token)
        && Number.isFinite(request?.requestedAt)
        && request.requestedAt <= currentTime
        && currentTime - request.requestedAt <= ICIMS_SUBMIT_REQUEST_TTL_MS
        && request.leafUrl === doc.defaultView?.location.href
        && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(request.applicationUrl, request.leafUrl),
      submitButton = isValidRequest ? (0, _finalSubmission.findIcimsLeafSubmitButton)(doc) : null;
    if (!isValidRequest || !submitButton) return sendResponse({ success: false, reason: "invalid-leaf-request" }),
      true;
    if (message.type === ICIMS_SUBMIT_LEAF_READY_EVENT) {
      let ticketKey = `${request.requestId}:${request.token}`;
      return ticketExpirations.has(ticketKey)
        ? sendResponse({ success: false, reason: "duplicate-leaf-ticket" })
        : (ticketExpirations.set(ticketKey, currentTime + ICIMS_SUBMIT_REQUEST_TTL_MS),
          pendingTicket = { ...request, button: submitButton },
          sendResponse({ success: true })),
        true
    }
    let ticket = pendingTicket;
    if (pendingTicket = null,
      !ticket
        || ticket.button !== submitButton
        || ["requestId", "token", "requestedAt", "applicationUrl", "leafUrl"].some(field => ticket[field] !== request[field]))
      return sendResponse({ success: false, reason: "missing-leaf-ticket" }),
        true;
    let hasInvalidField = false,
      handleInvalid = () => {
        hasInvalidField = true
      };
    doc.addEventListener("invalid", handleInvalid, true);
    try {
      submitButton.click(),
        sendResponse({
          success: !hasInvalidField,
          ...hasInvalidField ? { reason: "native-validation" } : {}
        })
    } catch {
      sendResponse({ success: false, reason: "leaf-submit-failed" })
    } finally {
      doc.removeEventListener("invalid", handleInvalid, true)
    }
    return true
  }
}
