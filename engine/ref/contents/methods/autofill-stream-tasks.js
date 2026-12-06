var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "AutofillStreamTasks", () => AutofillStreamTasks);
var _cancellation = require("./cancellation");
class AutofillStreamTasks {
  add(task) {
    this.tail = this.tail.then(async() => {
        if (!this.error) {
          if (this.signal?.aborted) throw new _cancellation.CancelledError;
          await task()
        }
      })
      .catch(error => {
        error instanceof _cancellation.CancelledError
          ? this.error = error
          : console.warn("[AutofillStreamTasks] field task failed")
      })
  }
  async drain() {
    if (await this.tail, this.error) throw this.error
  }
  constructor() {
    this.tail = Promise.resolve(),
      this.signal = (0, _cancellation.getCurrentCancelSignal)()
  }
}
