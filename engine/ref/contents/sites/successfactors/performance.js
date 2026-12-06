var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SuccessFactorsPerformance", () => SuccessFactorsPerformance);
class SuccessFactorsPerformance {
  count(counterName) {
    this.counters.set(counterName, (this.counters.get(counterName) || 0) + 1)
  }
  async measure(phase, task) {
    let startedAt = Date.now();
    try {
      return await task()
    } finally {
      let durationMs = Math.max(0, Date.now() - startedAt),
        stats = this.phases.get(phase) || { count: 0, totalMs: 0, maxMs: 0 };
      this.phases.set(phase, {
        count: stats.count + 1,
        totalMs: stats.totalMs + durationMs,
        maxMs: Math.max(stats.maxMs, durationMs)
      })
    }
  }
  snapshot() {
    return {
      elapsedMs: Math.max(0, Date.now() - this.started),
      phases: Object.fromEntries(this.phases),
      ...this.counters.size ? { counters: Object.fromEntries(this.counters) } : {}
    }
  }
  constructor() {
    this.started = Date.now(),
      this.counters = new Map,
      this.phases = new Map
  }
}
