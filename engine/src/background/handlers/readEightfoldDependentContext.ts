import { readEightfoldDependentContextInMainWorld } from "../eightfold-dependent-context-main";
import { parseEightfoldDependentFields, isEightfoldDependentApplicationUrl, parseEightfoldDependentContexts } from "../../core/eightfold-dependent-context";
const _default = async (req, res) => {
  const emptyResponse = {
    contexts: []
  };
  try {
    const sender = req.sender;
    const tabId = sender?.tab?.id;
    const frameId = sender?.frameId;
    const documentId = sender?.documentId;
    const pageUrl = sender?.url;
    const fields = parseEightfoldDependentFields(req.body?.fields);
    if (sender?.id !== chrome.runtime.id || !Number.isInteger(tabId) || tabId < 0 || !Number.isInteger(frameId) || frameId < 0 || typeof documentId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(documentId) || sender.documentLifecycle && sender.documentLifecycle !== "active" || !isEightfoldDependentApplicationUrl(pageUrl) || !fields || Object.keys(req.body || {}).some(bodyKey => bodyKey !== "fields")) {
      res.send(emptyResponse);
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        documentIds: [documentId]
      },
      world: "MAIN",
      func: readEightfoldDependentContextInMainWorld,
      args: [{
        pageUrl,
        fields
      }]
    });
    if (injectionResults.length !== 1 || injectionResults[0].frameId !== frameId || injectionResults[0].documentId !== documentId) {
      res.send(emptyResponse);
      return;
    }
    const contexts = parseEightfoldDependentContexts(injectionResults[0].result?.contexts);
    if (!contexts || contexts.some(context => !fields.some(field => context.inputId === field.inputId && context.fieldId === field.fieldId))) {
      res.send(emptyResponse);
      return;
    }
    res.send({
      contexts,
      documentId,
      frameId
    });
  } catch {
    res.send(emptyResponse);
  }
};
export default _default;
