var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeCardText(value) {
  return String(value ?? "").replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findJobdivaStartWithResumeCard(cards, isVisible) {
  let matchingCards = Array.from(cards)
    .filter(card => {
      let titleNodes = Array.from(card.querySelectorAll("h1, h2, h3, h4, h5, h6, div, span"))
        .filter(node => "start with my resume" === normalizeCardText(node.textContent));
      return !card.matches("[disabled]")
        && "true" !== card.getAttribute("aria-disabled")
        && isVisible(card)
        && 1 === titleNodes.length
    });
  return 1 === matchingCards.length ? matchingCards[0] : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findJobdivaStartWithResumeCard",
    () => findJobdivaStartWithResumeCard
  )
