import { createIcimsAuthContinuationHandler } from "../icims-auth-continuation";
const handleIcimsAuthContinuation = createIcimsAuthContinuationHandler({
  extensionId: chrome.runtime.id,
  storage: {
    get: async key => (await chrome.storage.session.get(key))[key],
    set: async (key, value) => {
      await chrome.storage.session.set({
        [key]: value
      });
    },
    remove: async key => {
      await chrome.storage.session.remove(key);
    }
  }
});
const _default = async (req, res) => {
  res.send(await handleIcimsAuthContinuation(req.body, req.sender ?? {}));
};
export default _default;
