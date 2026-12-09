import { indexedDBUtil, STORE_NAMES } from "../../utils/indexed-db";
const _default = async (req, res) => {
  try {
    const {
      linkedinJobId,
      externalJobId
    } = req.body;
    if (!linkedinJobId || !externalJobId) {
      res.send({
        success: false,
        message: "Linkedin Job ID and external job ID are required."
      });
      return;
    }
    await indexedDBUtil.set(`l_${linkedinJobId}`, {
      externalJobId,
      savedAt: new Date().toISOString()
    }, STORE_NAMES.EXTERNAL_JOB_IDS);
    res.send({
      success: true,
      message: "Data saved successfully!"
    });
  } catch (error) {
    console.error("Handler error:", error);
    res.send({
      success: false,
      message: `Failed to save data: ${error.message}`
    });
  }
};
export default _default;
