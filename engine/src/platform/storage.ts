// Stands in for @plasmohq/storage in the reference's modules: the same get/set/remove/watch, under a key prefix of the
// engine's own so nothing the extension stores is read or overwritten.
//
// Where it runs decides where it keeps things. In the worker (engine/dist/background.js), chrome.storage. In a page
// (engine/dist/content.js), the extension refuses its content scripts chrome.storage altogether (the worker restricts
// both areas to trusted contexts: docs/PRIVACY.md), so the engine's page side keeps what the reference stored in memory
// for the page's life: a reload starts it afresh, as a fresh install of the reference did.
import { PREFIX } from "../constants/platform";
const inPage = typeof window !== 'undefined' && typeof location !== 'undefined' && !/^(chrome|moz|safari-web)-extension:$/.test(location.protocol);

/** One memory area shared by every Storage of the page, with chrome.storage.onChanged's shape for its watchers. */
const memory = (() => {
  const data = new Map();
  const listeners = new Set();
  const emit = changes => {
    for (const listener of [...listeners]) {
      try {
        listener(changes);
      } catch {
        // a watcher's own failure stays its own
      }
    }
  };
  return {
    async get(keys) {
      if (keys === null || keys === undefined) return Object.fromEntries(data);
      const list = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(list.filter(key => data.has(key)).map(key => [key, data.get(key)]));
    },
    async set(entries) {
      const changes = {};
      for (const [key, value] of Object.entries(entries)) {
        changes[key] = {
          oldValue: data.get(key),
          newValue: value
        };
        data.set(key, value);
      }
      emit(changes);
    },
    async remove(keys) {
      const changes = {};
      for (const key of Array.isArray(keys) ? keys : [keys]) {
        if (!data.has(key)) continue;
        changes[key] = {
          oldValue: data.get(key)
        };
        data.delete(key);
      }
      if (Object.keys(changes).length > 0) emit(changes);
    },
    onChanged: {
      addListener: listener => listeners.add(listener),
      removeListener: listener => listeners.delete(listener)
    }
  };
})();
function areaOf(name) {
  if (inPage) return memory;
  const storage = globalThis.chrome?.storage;
  if (!storage) return memory;
  return name === 'session' ? storage.session ?? storage.local : storage.local;
}
function changesOf(area) {
  return area === memory ? memory.onChanged : globalThis.chrome?.storage?.onChanged;
}
function decode(raw) {
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
export class Storage {
  declare area: any;
  declare watchers: any;
  constructor(options: Record<string, any> = {}) {
    this.area = areaOf(options.area ?? 'local');
    this.watchers = new Map();
  }
  async get(key) {
    if (!this.area) return undefined;
    const name = PREFIX + key;
    const found = await this.area.get(name);
    return decode(found?.[name]);
  }
  async getItem(key) {
    return this.get(key);
  }
  async set(key, value) {
    if (!this.area) return;
    await this.area.set({
      [PREFIX + key]: JSON.stringify(value)
    });
  }
  async setItem(key, value) {
    return this.set(key, value);
  }
  async remove(key) {
    if (!this.area) return;
    await this.area.remove(PREFIX + key);
  }
  async removeItem(key) {
    return this.remove(key);
  }
  async getAll() {
    if (!this.area) return {};
    const all = await this.area.get(null);
    return Object.fromEntries(Object.entries(all ?? {}).filter(([key]) => key.startsWith(PREFIX)).map(([key, value]) => [key.slice(PREFIX.length), decode(value)]));
  }
  watch(callbacks) {
    const onChanged = changesOf(this.area);
    if (!onChanged) return false;
    for (const [key, callback] of Object.entries(callbacks ?? {})) {
      const listener = changes => {
        const change = changes[PREFIX + key];
        if (change) callback({
          newValue: decode(change.newValue),
          oldValue: decode(change.oldValue)
        });
      };
      onChanged.addListener(listener);
      this.watchers.set(key, listener);
    }
    return true;
  }
  unwatch(callbacks) {
    const onChanged = changesOf(this.area);
    for (const key of Object.keys(callbacks ?? {})) {
      const listener = this.watchers.get(key);
      if (listener && onChanged) onChanged.removeListener(listener);
      this.watchers.delete(key);
    }
    return true;
  }
}
export default Storage;
