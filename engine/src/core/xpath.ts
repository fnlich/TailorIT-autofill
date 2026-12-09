import { MAX_WARNED_EXPRESSIONS } from "../constants/core";
export function escapeXPath(value) {
  const text = String(value);
  return text.indexOf('"') === -1 ? `"${text}"` : text.indexOf("'") === -1 ? `'${text}'` : `concat('${text.replace(/'/g, "',\"'\",'")}')`;
}
const warnedExpressions = new Set();
function warnInvalidExpression(expression, error) {
  if (!warnedExpressions.has(expression)) if (!(warnedExpressions.size >= MAX_WARNED_EXPRESSIONS)) {
    warnedExpressions.add(expression);
    console.warn("[xpath] invalid expression, treated as no match:", expression, error);
  }
}
export function getFirstOrderedNode(xpath, contextNode?) {
  return document.evaluate(xpath, contextNode || document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
}
export function getFirstOrderedNodeSafe(xpath, contextNode: Node = document) {
  if (contextNode == null || contextNode === undefined) return null;
  try {
    return document.evaluate(xpath, contextNode, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
  } catch (error) {
    warnInvalidExpression(xpath, error);
    return null;
  }
}
export function getExactText(text) {
  const match = text.match(/^([^\.]+?)(?:\s+\.|$)/);
  const exactText = match ? match[1].trim() : text.trim();
  return exactText;
}
export function getFirstOrderedNodeByIndex(xpath, contextNode = document, index = 0) {
  try {
    const snapshot = document.evaluate(xpath, contextNode, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    if (snapshot.snapshotLength <= index) return null;
    return snapshot.snapshotItem(index);
  } catch (error) {
    console.error(`XPath error for query "${xpath}" with index ${index}:`, error);
    return null;
  }
}
export function getOrderedNodes(xpath, contextNode?) {
  const snapshot = document.evaluate(xpath, contextNode || document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  const nodes = [];
  for (let i = 0; i < snapshot.snapshotLength; i++) nodes.push(snapshot.snapshotItem(i));
  return nodes;
}
export function getOrderedNodesSafe(xpath, contextNode: Node = document) {
  let snapshot;
  if (!contextNode) return [];
  try {
    snapshot = document.evaluate(xpath, contextNode, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  } catch (error) {
    warnInvalidExpression(xpath, error);
    return [];
  }
  const nodes = [];
  for (let i = 0; i < snapshot.snapshotLength; i++) nodes.push(snapshot.snapshotItem(i));
  return nodes;
}
export function getFirstVisibleNode(xpath, contextNode) {
  const nodes = getOrderedNodes(xpath, contextNode);
  return nodes.find(node => {
    if (node.nodeType !== 1 || node.getClientRects().length === 0) return false;
    const view = node.ownerDocument.defaultView;
    if (!view) return false;
    const style = view.getComputedStyle(node);
    if (style.visibility === "hidden" || style.visibility === "collapse") return false;
    for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) if (ancestor.hasAttribute("hidden") || view.getComputedStyle(ancestor).display === "none") return false;
    return true;
  });
}
export const formatXpathString = text => text.replace(/"/g, '\\"').replace(/'/g, "\\'");
export const getXpathEndsWith = (attribute, suffix) => {
  const escapedSuffix = escapeXPath(suffix);
  return `substring(@${attribute}, string-length(@${attribute}) - string-length(${escapedSuffix}) +1) = ${escapedSuffix}`;
};
export const getXpathContainsText = text => `contains(translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), ${escapeXPath(text).toLowerCase()})`;
export const getXpathMatchText = text => `translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = ${escapeXPath(text).toLowerCase()}`;
