var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function createSingleFlightScheduler({ run: run, schedule: scheduleCallback, cancel: cancelCallback }) {
  let scheduledHandle, isScheduled = false;
  return {
    schedule() {
      isScheduled
        || (isScheduled = true,
          scheduledHandle = scheduleCallback(() => {
            isScheduled = false, scheduledHandle = undefined, run()
          }))
    },
    cancel() {
      isScheduled && (isScheduled = false,
        cancelCallback(scheduledHandle),
        scheduledHandle = undefined)
    }
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createSingleFlightScheduler",
    () => createSingleFlightScheduler
  )
