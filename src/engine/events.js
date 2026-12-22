// Tiny event bus. Event names and payloads are listed in CLAUDE.md.

export function createEvents() {
  const listeners = new Map();
  return {
    /** @returns {() => void} call it to stop listening */
    on(name, listener) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(listener);
      return () => listeners.get(name).delete(listener);
    },
    emit(name, payload) {
      for (const listener of listeners.get(name) ?? []) listener(payload);
    },
  };
}
