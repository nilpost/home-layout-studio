import { deserialize, serialize } from 'node:v8';

// Copy bytes as well as records. V8 serialization rejects SharedArrayBuffer
// itself and writes typed-array data into a separate serialization buffer.
function copy(value) {
  return deserialize(serialize(value));
}

export function createLocalProjectStore(initial = {}, { beforeCommit } = {}) {
  let state = copy({
    sessions: new Map(),
    projects: new Map(),
    resources: new Map(),
    ...initial
  });
  let active = false;

  return Object.freeze({
    transact(operation) {
      if (active) throw new Error('Nested transaction');
      active = true;
      try {
        const draft = copy(state);
        const { value, write = false } = operation(draft);
        const result = copy(value);
        if (write) {
          const next = copy(draft);
          beforeCommit?.();
          state = next;
        }
        return result;
      } finally {
        active = false;
      }
    }
  });
}
