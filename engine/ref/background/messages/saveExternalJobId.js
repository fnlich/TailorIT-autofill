require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _indexedDB = require("~utils/indexedDB");
let _default = async(req, res) => {
  try {
    let{ linkedinJobId: linkedinJobId, externalJobId: externalJobId } = req.body;
    if (!linkedinJobId || !externalJobId) {
      res.send({
        success: false,
        message: "Linkedin Job ID and external job ID are required."
      });
      return
    }
    await (0, _indexedDB.indexedDBUtil).set(
      `l_${linkedinJobId}`,
      { externalJobId: externalJobId, savedAt: new Date().toISOString() },
      _indexedDB.STORE_NAMES.EXTERNAL_JOB_IDS
    ),
      res.send({ success: true, message: "Data saved successfully!" })
  } catch (error) {
    console.error("Handler error:", error),
      res.send({ success: false, message: `Failed to save data: ${error.message}` })
  }
};
exports.default = _default
