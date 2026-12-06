var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "delay", () => _delay.delay),
  parcelHelpers.export(exports, "executeSequentially", () => executeSequentially);
var _delay = require("~utils/delay");
async function executeSequentially(...tasks) {
  for (let task of tasks) {
    let func;
    let delayMs = 1200;
    if ("function" == typeof task) func = task;
    else if ("object" == typeof task && task.func) func = task.func,
      "number" == typeof task.delay && (delayMs = task.delay);
    else {
      console.warn("Skipping invalid argument:", task);
      continue
    }
    try {
      await func()
    } catch (error) {
      console.error(`Error in function ${func.name}:`, error)
    }
    await (0, _delay.delay)(delayMs)
  }
}
