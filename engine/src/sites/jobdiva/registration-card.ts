function normalizeCardText(value) {
  return String(value ?? "").replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function findJobdivaStartWithResumeCard(cards, isVisible) {
  const matchingCards = Array.from(cards).filter(card => {
    const titleNodes = Array.from(card.querySelectorAll("h1, h2, h3, h4, h5, h6, div, span")).filter(node => normalizeCardText(node.textContent) === "start with my resume");
    return !card.matches("[disabled]") && card.getAttribute("aria-disabled") !== "true" && isVisible(card) && titleNodes.length === 1;
  });
  return matchingCards.length === 1 ? matchingCards[0] : null;
}
