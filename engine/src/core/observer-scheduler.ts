export function createSingleFlightScheduler({
  run,
  schedule: scheduleCallback,
  cancel: cancelCallback
}) {
  let scheduledHandle;
  let isScheduled = false;
  return {
    schedule() {
      if (!isScheduled) {
        isScheduled = true;
        scheduledHandle = scheduleCallback(() => {
          isScheduled = false;
          scheduledHandle = undefined;
          run();
        });
      }
    },
    cancel() {
      if (isScheduled) {
        isScheduled = false;
        cancelCallback(scheduledHandle);
        scheduledHandle = undefined;
      }
    }
  };
}
