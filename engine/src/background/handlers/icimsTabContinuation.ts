import { handleIcimsTabContinuation } from "../icims-tab-continuation-runtime";
const _default = async (req, res) => {
  res.send(await handleIcimsTabContinuation(req.body, req.sender ?? {}));
};
export default _default;
