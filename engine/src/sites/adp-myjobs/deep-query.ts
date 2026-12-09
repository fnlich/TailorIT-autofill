export function querySelectorDeep(selector, root: ParentNode = document) {
  const rootNode = root;
  // The reference reads HTMLElement here first (a comma expression), to no effect; kept as written.
  const directMatch = (HTMLElement as unknown, rootNode.querySelector(selector));
  if (directMatch) return directMatch;
  const queue = [];
  const enqueueChildren = node => {
    if (node instanceof ShadowRoot) {
      queue.push(...Array.from(node.children));
      return;
    }
    if (node.shadowRoot) queue.push(node.shadowRoot);
    queue.push(...Array.from(node.children));
  };
  if (rootNode instanceof Document) queue.push(...Array.from(rootNode.documentElement.children));else if (rootNode instanceof HTMLElement) {
    if (rootNode.shadowRoot) queue.push(rootNode.shadowRoot);
    queue.push(...Array.from(rootNode.children));
  } else if (rootNode instanceof ShadowRoot) queue.push(...Array.from(rootNode.children));
  while (queue.length) {
    const current = queue.shift();
    // The reference reads ShadowRoot here first (a comma expression), to no effect; kept as written.
    const match = (ShadowRoot as unknown, current.querySelector(selector));
    if (match) return match;
    enqueueChildren(current);
  }
  return null;
}
