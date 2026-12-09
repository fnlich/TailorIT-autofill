import { CancelledError, getCurrentCancelSignal } from "./cancellation";
export class AutofillStreamTasks {
  declare error: any;
  declare signal: any;
  declare tail: any;
  add(task) {
    this.tail = this.tail.then(async () => {
      if (!this.error) {
        if (this.signal?.aborted) throw new CancelledError();
        await task();
      }
    }).catch(error => {
      if (error instanceof CancelledError) this.error = error;else console.warn("[AutofillStreamTasks] field task failed");
    });
  }
  async drain() {
    await this.tail;
    if (this.error) throw this.error;
  }
  constructor() {
    this.tail = Promise.resolve();
    this.signal = getCurrentCancelSignal();
  }
}
