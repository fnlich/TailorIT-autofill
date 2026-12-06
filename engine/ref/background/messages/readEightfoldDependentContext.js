require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _eightfoldDependentContextMain = require("~background/eightfold-dependent-context-main"),
  _eightfoldDependentContext = require("~core/eightfold-dependent-context");
let _default = async(req, res) => {
  let emptyResponse = { contexts: [] };
  try {
    let sender = req.sender,
      tabId = sender?.tab?.id,
      frameId = sender?.frameId,
      documentId = sender?.documentId,
      pageUrl = sender?.url,
      fields = (0, _eightfoldDependentContext.parseEightfoldDependentFields)(req.body?.fields);
    if (sender?.id !== chrome.runtime.id
      || !Number.isInteger(tabId)
      || tabId < 0
      || !Number.isInteger(frameId)
      || frameId < 0
      || "string" != typeof documentId
      || !/^[A-Za-z0-9_-]{1,128}$/.test(documentId)
      || sender.documentLifecycle && "active" !== sender.documentLifecycle
      || !(0,
        _eightfoldDependentContext.isEightfoldDependentApplicationUrl)(pageUrl)
      || !fields
      || Object.keys(req.body || {}).some(bodyKey => "fields" !== bodyKey)) {
      res.send(emptyResponse);
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, documentIds: [documentId] },
      world: "MAIN",
      func: _eightfoldDependentContextMain.readEightfoldDependentContextInMainWorld,
      args: [{ pageUrl: pageUrl, fields: fields }]
    });
    if (1 !== injectionResults.length
      || injectionResults[0].frameId !== frameId
      || injectionResults[0].documentId !== documentId) {
      res.send(emptyResponse);
      return
    }
    let contexts = (0, _eightfoldDependentContext.parseEightfoldDependentContexts)(injectionResults[0].result?.contexts);
    if (!contexts
      || contexts.some(context => !fields.some(field => context.inputId === field.inputId && context.fieldId === field.fieldId))) {
      res.send(emptyResponse);
      return
    }
    res.send({ contexts: contexts, documentId: documentId, frameId: frameId })
  } catch {
    res.send(emptyResponse)
  }
};
exports.default = _default
