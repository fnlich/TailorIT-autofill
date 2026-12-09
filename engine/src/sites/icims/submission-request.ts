import { isIcimsPacketTicketForFrame, isIcimsPacketLeaf } from "../../core/icims-submit-request";
import { getIcimsNavigationAction, ICIMS_SUBMIT_REQUEST_EVENT, getIcimsJobRoute, findIcimsFinalSubmitButton, findIcimsPacketLeafFrame, findIcimsLeafSubmitButton } from "./final-submission";
import { ICIMS_SUBMIT_REQUEST_TTL_MS } from "../../constants/core";
import { ICIMS_SUBMIT_LEAF_READY_EVENT, ICIMS_SUBMIT_LEAF_CLICK_EVENT } from "../../constants/sites/icims";
export async function prepareIcimsNavigationSubmission(doc, prepareSubmission, saveContinuation) {
  if (!(await prepareSubmission())) {
    console.warn('[IcimsSubmit] {"reason":"submission-preparation-failed"}');
    return false;
  }
  const navigationAction = getIcimsNavigationAction(doc);
  return navigationAction?.type !== "submit" || !!navigationAction.final || (await saveContinuation()) !== false || (console.warn('[IcimsSubmit] {"reason":"continuation-save-failed"}'), false);
}
export { ICIMS_SUBMIT_LEAF_READY_EVENT };
export { ICIMS_SUBMIT_LEAF_CLICK_EVENT };
const boundDocuments = new WeakSet();
export function bindIcimsSubmissionRequests(doc, runtime, prepareSubmission, leafSubmitClient) {
  if (!boundDocuments.has(doc)) {
    boundDocuments.add(doc);
    runtime.onMessage.addListener(createIcimsSubmitRequestHandler(doc, runtime.id, prepareSubmission, Date.now, leafSubmitClient));
    runtime.onMessage.addListener(createIcimsLeafSubmitRequestHandler(doc, runtime.id));
  }
}
export function createIcimsSubmitRequestHandler(doc, extensionId, prepareSubmission, now = Date.now, leafSubmitClient) {
  const requestExpirations = new Map();
  let isSubmitting = false;
  const cancelLeafSubmit = async () => {
    try {
      await leafSubmitClient?.cancel(doc);
    } catch {}
  };
  return (message, sender, sendResponse) => {
    if (message?.type === ICIMS_SUBMIT_REQUEST_EVENT) {
      (async () => {
        const request = message.data;
        const currentTime = now();
        for (const [requestId, expiresAt] of requestExpirations) if (expiresAt < currentTime) requestExpirations.delete(requestId);
        if (!extensionId || sender.id !== extensionId || sender.tab !== undefined || request?.fromAgent !== false || typeof request?.requestId !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(request.requestId) || !Number.isFinite(request?.requestedAt) || request.requestedAt > currentTime || currentTime - request.requestedAt > ICIMS_SUBMIT_REQUEST_TTL_MS || typeof request?.applicationUrl !== "string" || request.applicationUrl !== doc.defaultView?.location.href || !getIcimsJobRoute(request.applicationUrl) || requestExpirations.has(request.requestId) || isSubmitting) {
          sendResponse({
            success: false,
            reason: "invalid-request"
          });
          return;
        }
        requestExpirations.set(request.requestId, currentTime + ICIMS_SUBMIT_REQUEST_TTL_MS);
        const navigationAction = getIcimsNavigationAction(doc);
        const submitButton = navigationAction?.element ?? findIcimsFinalSubmitButton(doc);
        const leafFrame = submitButton ? null : navigationAction?.frame ?? findIcimsPacketLeafFrame(doc);
        const leafFrameSrc = leafFrame?.src;
        if (navigationAction?.type !== "submit" || !submitButton && (!leafFrame || !leafSubmitClient)) {
          sendResponse({
            success: false,
            reason: "not-final"
          });
          return;
        }
        isSubmitting = true;
        try {
          let ticket;
          if (leafFrame && leafSubmitClient) {
            const prepareResult = await leafSubmitClient.prepare({
              requestId: request.requestId,
              requestedAt: request.requestedAt,
              applicationUrl: request.applicationUrl,
              leafUrl: leafFrame.src
            });
            ticket = prepareResult.ticket;
            if (!prepareResult.success || !ticket || ticket.requestId !== request.requestId || ticket.requestedAt !== request.requestedAt || !isIcimsPacketTicketForFrame(request.applicationUrl, leafFrame.src, ticket, now())) {
              sendResponse({
                success: false,
                reason: typeof prepareResult.reason === "string" && /^[a-z_-]{1,64}$/.test(prepareResult.reason) ? prepareResult.reason : "leaf-not-ready"
              });
              return;
            }
          }
          if (!(await prepareSubmission(doc, ticket))) {
            sendResponse({
              success: false,
              reason: "prepare-failed"
            });
            return;
          }
          if (now() - request.requestedAt > ICIMS_SUBMIT_REQUEST_TTL_MS || doc.defaultView?.location.href !== request.applicationUrl || getIcimsNavigationAction(doc)?.type !== "submit" || (submitButton ? (getIcimsNavigationAction(doc)?.element ?? findIcimsFinalSubmitButton(doc)) !== submitButton : (getIcimsNavigationAction(doc)?.frame ?? findIcimsPacketLeafFrame(doc)) !== leafFrame || leafFrame?.src !== leafFrameSrc)) {
            await cancelLeafSubmit();
            sendResponse({
              success: false,
              reason: "page-changed"
            });
            return;
          }
          if (submitButton) submitButton.click();else if (!ticket || !leafSubmitClient || !(await leafSubmitClient.click(ticket)).success) {
            await cancelLeafSubmit();
            sendResponse({
              success: false,
              reason: "leaf-submit-failed"
            });
            return;
          }
          sendResponse({
            success: true
          });
        } catch {
          await cancelLeafSubmit();
          sendResponse({
            success: false,
            reason: "submit-failed"
          });
        } finally {
          isSubmitting = false;
        }
      })();
      return true;
    }
  };
}
export function createIcimsLeafSubmitRequestHandler(doc, extensionId, now = Date.now) {
  let pendingTicket = null;
  const ticketExpirations = new Map();
  return (message, sender, sendResponse) => {
    if (![ICIMS_SUBMIT_LEAF_READY_EVENT, ICIMS_SUBMIT_LEAF_CLICK_EVENT].includes(message?.type)) return;
    const request = message.data;
    const currentTime = now();
    for (const [ticketKey, expiresAt] of ticketExpirations) if (expiresAt < currentTime) ticketExpirations.delete(ticketKey);
    const isValidRequest = extensionId && sender.id === extensionId && sender.tab === undefined && typeof request?.requestId === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(request.requestId) && typeof request?.token === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(request.token) && Number.isFinite(request?.requestedAt) && request.requestedAt <= currentTime && currentTime - request.requestedAt <= ICIMS_SUBMIT_REQUEST_TTL_MS && request.leafUrl === doc.defaultView?.location.href && isIcimsPacketLeaf(request.applicationUrl, request.leafUrl);
    const submitButton = isValidRequest ? findIcimsLeafSubmitButton(doc) : null;
    if (!isValidRequest || !submitButton) {
      sendResponse({
        success: false,
        reason: "invalid-leaf-request"
      });
      return true;
    }
    if (message.type === ICIMS_SUBMIT_LEAF_READY_EVENT) {
      const ticketKey = `${request.requestId}:${request.token}`;
      if (ticketExpirations.has(ticketKey)) sendResponse({
        success: false,
        reason: "duplicate-leaf-ticket"
      });else {
        ticketExpirations.set(ticketKey, currentTime + ICIMS_SUBMIT_REQUEST_TTL_MS);
        pendingTicket = {
          ...request,
          button: submitButton
        };
        sendResponse({
          success: true
        });
      }
      return true;
    }
    const ticket = pendingTicket;
    pendingTicket = null;
    if (!ticket || ticket.button !== submitButton || ["requestId", "token", "requestedAt", "applicationUrl", "leafUrl"].some(field => ticket[field] !== request[field])) {
      sendResponse({
        success: false,
        reason: "missing-leaf-ticket"
      });
      return true;
    }
    let hasInvalidField = false;
    const handleInvalid = () => {
      hasInvalidField = true;
    };
    doc.addEventListener("invalid", handleInvalid, true);
    try {
      submitButton.click();
      sendResponse({
        success: !hasInvalidField,
        ...(hasInvalidField ? {
          reason: "native-validation"
        } : {})
      });
    } catch {
      sendResponse({
        success: false,
        reason: "leaf-submit-failed"
      });
    } finally {
      doc.removeEventListener("invalid", handleInvalid, true);
    }
    return true;
  };
}
