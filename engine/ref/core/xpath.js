var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function escapeXPath(value) {
  let text = String(value);
  return -1 === text.indexOf('"')
    ? `"${text}"`
    : -1 === text.indexOf("'") ? `'${text}'` : `concat('${text.replace(/'/g, "',\"'\",'")}')`
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "escapeXPath", () => escapeXPath),
  parcelHelpers.export(exports, "getFirstOrderedNode", () => getFirstOrderedNode),
  parcelHelpers.export(exports, "getFirstOrderedNodeSafe", () => getFirstOrderedNodeSafe),
  parcelHelpers.export(exports, "getExactText", () => getExactText),
  parcelHelpers.export(exports, "getFirstOrderedNodeByIndex", () => getFirstOrderedNodeByIndex),
  parcelHelpers.export(exports, "getOrderedNodes", () => getOrderedNodes),
  parcelHelpers.export(exports, "getOrderedNodesSafe", () => getOrderedNodesSafe),
  parcelHelpers.export(exports, "getFirstVisibleNode", () => getFirstVisibleNode),
  parcelHelpers.export(exports, "formatXpathString", () => formatXpathString),
  parcelHelpers.export(exports, "getXpathEndsWith", () => getXpathEndsWith),
  parcelHelpers.export(exports, "getXpathContainsText", () => getXpathContainsText),
  parcelHelpers.export(exports, "getXpathMatchText", () => getXpathMatchText);
let MAX_WARNED_EXPRESSIONS = 200, warnedExpressions = new Set;
function warnInvalidExpression(expression, error) {
  !warnedExpressions.has(expression)
    && (warnedExpressions.size >= MAX_WARNED_EXPRESSIONS
      || (warnedExpressions.add(expression),
        console.warn("[xpath] invalid expression, treated as no match:", expression, error)))
}
function getFirstOrderedNode(xpath, contextNode) {
  return document.evaluate(
    xpath,
    contextNode || document,
    null,
    XPathResult.FIRST_ORDERED_NODE_TYPE,
    null
  ).singleNodeValue
}
function getFirstOrderedNodeSafe(xpath, contextNode = document) {
  if (null == contextNode || undefined === contextNode) return null;
  try {
    return document.evaluate(xpath, contextNode, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
  } catch (error) {
    return warnInvalidExpression(xpath, error), null
  }
}
function getExactText(text) {
  let match = text.match(/^([^\.]+?)(?:\s+\.|$)/),
    exactText = match ? match[1].trim() : text.trim();
  return exactText
}
function getFirstOrderedNodeByIndex(xpath, contextNode = document, index = 0) {
  try {
    let snapshot = document.evaluate(xpath, contextNode, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    if (snapshot.snapshotLength <= index) return null;
    return snapshot.snapshotItem(index)
  } catch (error) {
    return console.error(`XPath error for query "${xpath}" with index ${index}:`, error),
      null
  }
}
function getOrderedNodes(xpath, contextNode) {
  let snapshot = document.evaluate(
      xpath,
      contextNode || document,
      null,
      XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
      null
    ),
    nodes = [];
  for (let i = 0; i < snapshot.snapshotLength; i++) nodes.push(snapshot.snapshotItem(i));
  return nodes
}
function getOrderedNodesSafe(xpath, contextNode = document) {
  let snapshot;
  if (!contextNode) return [];
  try {
    snapshot = document.evaluate(xpath, contextNode, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null)
  } catch (error) {
    return warnInvalidExpression(xpath, error), []
  }
  let nodes = [];
  for (let i = 0; i < snapshot.snapshotLength; i++) nodes.push(snapshot.snapshotItem(i));
  return nodes
}
function getFirstVisibleNode(xpath, contextNode) {
  let nodes = getOrderedNodes(xpath, contextNode);
  return nodes.find(node => {
    if (1 !== node.nodeType || 0 === node.getClientRects().length) return false;
    let view = node.ownerDocument.defaultView;
    if (!view) return false;
    let style = view.getComputedStyle(node);
    if ("hidden" === style.visibility || "collapse" === style.visibility) return false;
    for (let ancestor = node; ancestor; ancestor = ancestor.parentElement)
      if (ancestor.hasAttribute("hidden") || "none" === view.getComputedStyle(ancestor).display) return false;
    return true
  })
}
let formatXpathString = text => text.replace(/"/g, '\\"').replace(/'/g, "\\'"),
  getXpathEndsWith = (attribute, suffix) => {
    let escapedSuffix = escapeXPath(suffix);
    return`substring(@${attribute}, string-length(@${attribute}) - string-length(${escapedSuffix}) +1) = ${escapedSuffix}`
  },
  getXpathContainsText = text => `contains(translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), ${escapeXPath(text).toLowerCase()})`,
  getXpathMatchText = text => `translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = ${escapeXPath(text).toLowerCase()}`
