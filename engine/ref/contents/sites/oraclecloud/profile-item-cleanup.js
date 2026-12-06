var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function clearOracleProfileItems(adapter) {
  for (let attempt = 0; attempt < 100; attempt++) {
    let items = adapter.readItems();
    if (!items) return false;
    if (0 === items.length) return adapter.confirmEmpty();
    if (!adapter.deleteItem(items[0])) return false;
    let isRemoved = await adapter.waitForRemoval(() => {
      adapter.confirmDelete();
      let remainingItems = adapter.readItems();
      return null !== remainingItems && remainingItems.length < items.length
    });
    if (!isRemoved) return false
  }
  return adapter.readItems()?.length === 0 && adapter.confirmEmpty()
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "clearOracleProfileItems", () => clearOracleProfileItems)
