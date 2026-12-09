import { delay } from "../../../utils/delay";
export { delay } from "../../../utils/delay";
export async function executeSequentially(...tasks) {
  for (const task of tasks) {
    let func;
    let delayMs = 1200;
    if (typeof task === "function") func = task;else if (typeof task === "object" && task.func) {
      func = task.func;
      if (typeof task.delay === "number") delayMs = task.delay;
    } else {
      console.warn("Skipping invalid argument:", task);
      continue;
    }
    try {
      await func();
    } catch (error) {
      console.error(`Error in function ${func.name}:`, error);
    }
    await delay(delayMs);
  }
}
