require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _indexedDB = require("~utils/indexedDB");
let _default = async(req, res) => {
  try {
    let count = await (0, _indexedDB.indexedDBUtil).count(_indexedDB.STORE_NAMES.EXTERNAL_JOB_IDS);
    res.send({ success: true, count: count })
  } catch (error) {
    console.error("Handler error:", error),
      res.send({ success: false })
  }
};
exports.default = _default
