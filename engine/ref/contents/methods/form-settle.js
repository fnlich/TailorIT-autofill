var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function waitForFormToSettle(root, { quietMs: quietMs = 400, maxMs: maxMs = 3e3 } = {}) {
  return "undefined" == typeof MutationObserver
    ? Promise.resolve()
    : new Promise(resolve => {
      let quietTimer, maxTimer;
      let observer = new MutationObserver(() => {
        clearTimeout(quietTimer),
          quietTimer = setTimeout(finish, quietMs)
      });
      function finish() {
        observer.disconnect(),
          clearTimeout(quietTimer),
          clearTimeout(maxTimer),
          resolve()
      }
      observer.observe(root, { childList: true, subtree: true }),
        quietTimer = setTimeout(finish, quietMs),
        maxTimer = setTimeout(finish, maxMs)
    })
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "waitForFormToSettle", () => waitForFormToSettle)
