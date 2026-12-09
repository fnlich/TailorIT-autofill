export async function clearOracleProfileItems(adapter) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const items = adapter.readItems();
    if (!items) return false;
    if (items.length === 0) return adapter.confirmEmpty();
    if (!adapter.deleteItem(items[0])) return false;
    const isRemoved = await adapter.waitForRemoval(() => {
      adapter.confirmDelete();
      const remainingItems = adapter.readItems();
      return remainingItems !== null && remainingItems.length < items.length;
    });
    if (!isRemoved) return false;
  }
  return adapter.readItems()?.length === 0 && adapter.confirmEmpty();
}
