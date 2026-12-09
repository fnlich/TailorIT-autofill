import { createIcimsAutofillApplicationResolver } from "../icims-autofill-application";
const resolveIcimsAutofillApplication = createIcimsAutofillApplicationResolver({
  extensionId: chrome.runtime.id,
  getFrames: async tabId => (await chrome.webNavigation.getAllFrames({
    tabId
  })) || []
});
const _default = async (req, res) => {
  res.send(await resolveIcimsAutofillApplication(req.body, req.sender ?? {}));
};
export default _default;
