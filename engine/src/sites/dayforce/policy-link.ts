export async function openDayforcePolicyLink(link, openPolicyUrl) {
  if (!link.isConnected || !["https://www.dayforce.com/privacy", "https://www.dayforce.com/terms"].includes(link.href)) return false;
  const preventNavigation = event => event.preventDefault();
  try {
    const response = await openPolicyUrl(link.href);
    if (!response?.ok || !link.isConnected) return false;
    link.addEventListener("click", preventNavigation, {
      capture: true
    });
    link.click();
    return true;
  } catch {
    return false;
  } finally {
    link.removeEventListener("click", preventNavigation, {
      capture: true
    });
  }
}
