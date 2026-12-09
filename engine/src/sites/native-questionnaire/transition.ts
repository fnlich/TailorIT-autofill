export function watchFormTransition(targetDocument, initialSignature, readSignature, onTransition, timeoutMs = 30000) {
  let debounceTimer;
  let isStopped = false;
  const stop = () => {
    isStopped = true;
    observer.disconnect();
    clearTimeout(debounceTimer);
    clearTimeout(timeoutTimer);
  };
  const checkTransition = () => {
    if (isStopped) return;
    const currentSignature = readSignature();
    if (currentSignature && currentSignature !== initialSignature) {
      stop();
      onTransition();
    }
  };
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(checkTransition, 100);
  });
  const timeoutTimer = setTimeout(stop, timeoutMs);
  observer.observe(targetDocument.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["style", "class", "hidden", "aria-hidden", "disabled"]
  });
  return stop;
}
