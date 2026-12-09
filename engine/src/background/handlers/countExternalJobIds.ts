import { indexedDBUtil, STORE_NAMES } from "../../utils/indexed-db";
const _default = async (req, res) => {
  try {
    const count = await indexedDBUtil.count(STORE_NAMES.EXTERNAL_JOB_IDS);
    res.send({
      success: true,
      count
    });
  } catch (error) {
    console.error("Handler error:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
