// 2026-12-10 (the audit's review, D-1): refused, every time. The reference opened Dayforce's privacy and terms pages
// (www.dayforce.com) in two new tabs while it filled the registration form, and then ticked the account's agreement
// box: a fill that crosses to another site and opens new tabs by itself, which the owner's rule forbids
// (docs/SPEC-AMENDMENTS.md, "A fill never crosses to another site or a new tab by itself"). Until S4-05 the worker's
// sender named no window, so every open was refused for that reason; S4-05 gave the sender its window for the handlers
// that read it, and this handler now refuses on its own. The Dayforce filler reads the refusal, opens no link and
// leaves the agreement box for the person (sites/dayforce/agreements.ts; the filler counts the agreement as missed).
const _default = async (_req, res) => {
  res.send({
    ok: false
  });
};
export default _default;
