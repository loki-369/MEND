import type { Investigation } from "../core/types.ts";

const DB = "mend";
const STORE = "investigations";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open local storage"));
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("Local storage error"));
      }),
  );
}

export const putInvestigation = (inv: Investigation) => tx("readwrite", (s) => s.put(inv)).then(() => undefined);
export const getInvestigation = (id: string) => tx<Investigation | undefined>("readonly", (s) => s.get(id));
export const deleteInvestigation = (id: string) => tx("readwrite", (s) => s.delete(id)).then(() => undefined);
export async function listInvestigations(): Promise<Investigation[]> {
  const all = await tx<Investigation[]>("readonly", (s) => s.getAll());
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
