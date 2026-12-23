/** A small key-value store on IndexedDB. Each part of the app's state is saved under its own key. */
const DB_NAME = "optimaxx";
const STORE = "state";

let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

export async function readAll(): Promise<Map<string, unknown>> {
  const store = (await open()).transaction(STORE).objectStore(STORE);
  return new Promise((resolve, reject) => {
    const keys = store.getAllKeys();
    const values = store.getAll();
    store.transaction.oncomplete = () =>
      resolve(new Map(keys.result.map((key, i) => [key as string, values.result[i] as unknown])));
    store.transaction.onabort = () => reject(store.transaction.error);
  });
}

export async function write(key: string, value: unknown): Promise<void> {
  const tx = (await open()).transaction(STORE, "readwrite");
  return new Promise((resolve, reject) => {
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

/**
 * Makes this the only tab using the data, so two tabs can't overwrite each other or count a
 * finished timer twice. Resolves to false if another tab has it. `steal` takes it anyway, and
 * the other tab's `onLost` runs.
 */
export function claimTab(steal: boolean, onLost: () => void): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    let held = false;
    // Waiting a moment covers a reload, where the old page may still be letting go.
    const options = steal ? { steal } : { signal: AbortSignal.timeout(1000) };
    navigator.locks
      .request("optimaxx", options, () => {
        held = true;
        resolve(true);
        return new Promise<never>(() => {}); // hold it until the tab closes
      })
      .catch(() => (held ? onLost() : resolve(false)));
  });
}
