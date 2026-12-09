const _default = async (req, res) => {
  const delayMs = req.body?.ms;
  let isWorkdaySender = false;
  try {
    const senderUrl = new URL(req.sender?.url || "");
    isWorkdaySender = senderUrl.protocol === "https:" && senderUrl.hostname.endsWith(".myworkdayjobs.com");
  } catch {}
  if (!isWorkdaySender || typeof delayMs !== "number" || !Number.isFinite(delayMs) || delayMs <= 0 || delayMs > 2000) {
    res.send({
      elapsed: false
    });
    return;
  }
  await new Promise(resolve => setTimeout(resolve, delayMs));
  res.send({
    elapsed: true
  });
};
export default _default;
