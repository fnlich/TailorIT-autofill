import { createAtsEntryHandoffHandler } from "../ats-entry-handoff";
const handleAtsEntryHandoff = createAtsEntryHandoffHandler({
  extensionId: chrome.runtime.id,
  getTopLevelUrl: async tabId => (await chrome.tabs.get(tabId)).url ?? null,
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
  res.send(await handleAtsEntryHandoff(req.body, req.sender));
};
export default _default;
