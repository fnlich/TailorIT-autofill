export function waitForFormToSettle(root, {
  quietMs = 400,
  maxMs = 3000
} = {}) {
  return typeof MutationObserver === "undefined" ? Promise.resolve() : new Promise(resolve => {
    let quietTimer;
    let maxTimer;
    const observer = new MutationObserver(() => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(finish, quietMs);
    });
    function finish() {
      observer.disconnect();
      clearTimeout(quietTimer);
      clearTimeout(maxTimer);
      resolve();
    }
    observer.observe(root, {
      childList: true,
      subtree: true
    });
    quietTimer = setTimeout(finish, quietMs);
    maxTimer = setTimeout(finish, maxMs);
  });
}
