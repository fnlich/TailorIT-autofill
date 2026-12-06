require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  let delayMs = req.body?.ms, isWorkdaySender = false;
  try {
    let senderUrl = new URL(req.sender?.url || "");
    isWorkdaySender = "https:" === senderUrl.protocol && senderUrl.hostname.endsWith(".myworkdayjobs.com")
  } catch {}
  if (!isWorkdaySender || "number" != typeof delayMs || !Number.isFinite(delayMs) || delayMs <= 0 || delayMs > 2e3) {
    res.send({ elapsed: false });
    return
  }
  await new Promise(resolve => setTimeout(resolve, delayMs)),
    res.send({ elapsed: true })
};
exports.default = _default
