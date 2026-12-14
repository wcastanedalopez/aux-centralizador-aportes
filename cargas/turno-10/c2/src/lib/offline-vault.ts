/**
 * ============================================================================
 *  BÓVEDA OFFLINE REAL (IndexedDB)  ·  Bandeja de salida Local-First
 * ============================================================================
 *  Por qué IndexedDB y no localStorage: localStorage solo guarda texto. El
 *  código anterior hacía JSON.stringify de objetos File y las fotos se
 *  perdían en silencio al quedarse sin señal. IndexedDB guarda Blobs reales.
 *
 *  Modelo: cada expediente creado en campo (con o sin señal) entra PRIMERO
 *  aquí con un id UUID generado en el celular. El sincronizador
 *  (supabase-service.syncOutbox) lo sube cuando hay red. Como el id es el
 *  mismo en cada reintento, subir dos veces NO duplica (idempotencia).
 *
 *  Sin dependencias externas: API nativa envuelta en promesas.
 * ============================================================================
 */

const DB_NAME = "aleya-boveda";
const DB_VERSION = 1;
const OUTBOX = "bandeja_salida";
const KV = "clave_valor";

export type OutboxStatus = "PENDIENTE" | "SUBIENDO" | "ERROR";

export interface VaultPhoto {
  blob: Blob;
  mime: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
  lqip: string;
}

export interface OutboxJob<TPayload = unknown> {
  id: string;
  kind: "PET";
  createdAt: string;
  status: OutboxStatus;
  attempts: number;
  nextAttemptAt: number;
  lastError: string | null;
  payload: TPayload;
  photos: VaultPhoto[];
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function isVaultAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  if (!isVaultAvailable()) return Promise.reject(new Error("Este navegador no tiene IndexedDB (modo privado muy restrictivo)."));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(OUTBOX)) db.createObjectStore(OUTBOX, { keyPath: "id" });
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error("No se pudo abrir la bóveda offline."));
      };
      req.onblocked = () => reject(new Error("Cierra otras pestañas de la app y vuelve a intentar."));
    });
  }
  return dbPromise;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const s = tx.objectStore(store);
        let result: T | undefined;
        const req = fn(s);
        if (req) req.onsuccess = () => (result = req.result);
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error ?? new Error("Error en la bóveda offline."));
        tx.onabort = () => reject(tx.error ?? new Error("Operación cancelada (¿almacenamiento lleno?)."));
      }),
  );
}

// ------------------------------- BANDEJA DE SALIDA ---------------------------

export async function enqueueJob<T>(job: Omit<OutboxJob<T>, "status" | "attempts" | "nextAttemptAt" | "lastError" | "createdAt">): Promise<void> {
  const full: OutboxJob<T> = {
    ...job,
    createdAt: new Date().toISOString(),
    status: "PENDIENTE",
    attempts: 0,
    nextAttemptAt: 0,
    lastError: null,
  };
  await run(OUTBOX, "readwrite", (s) => s.put(full));
  notifyChange();
}

export async function listJobs<T = unknown>(): Promise<OutboxJob<T>[]> {
  const all = (await run<OutboxJob<T>[]>(OUTBOX, "readonly", (s) => s.getAll() as IDBRequest<OutboxJob<T>[]>)) ?? [];
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function countJobs(): Promise<number> {
  if (!isVaultAvailable()) return 0;
  try {
    return (await run<number>(OUTBOX, "readonly", (s) => s.count())) ?? 0;
  } catch {
    return 0;
  }
}

export async function updateJob(id: string, patch: Partial<Pick<OutboxJob, "status" | "attempts" | "nextAttemptAt" | "lastError">>): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(OUTBOX, "readwrite");
    const s = tx.objectStore(OUTBOX);
    const getReq = s.get(id);
    getReq.onsuccess = () => {
      const current = getReq.result as OutboxJob | undefined;
      if (current) s.put({ ...current, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("No se pudo actualizar la bandeja."));
  });
  notifyChange();
}

export async function removeJob(id: string): Promise<void> {
  await run(OUTBOX, "readwrite", (s) => s.delete(id));
  notifyChange();
}

/** Backoff exponencial con tope de 15 min: 30s, 1m, 2m, 4m, 8m, 15m... */
export function nextBackoff(attempts: number): number {
  const seconds = Math.min(15 * 60, 30 * 2 ** Math.max(0, attempts - 1));
  return Date.now() + seconds * 1000;
}

// ------------------------------- CLAVE/VALOR ---------------------------------
// Guarda datos del modo demo y borradores con Blobs (structured clone).

export async function kvGet<T>(key: string): Promise<T | undefined> {
  if (!isVaultAvailable()) return undefined;
  try {
    return await run<T>(KV, "readonly", (s) => s.get(key) as IDBRequest<T>);
  } catch {
    return undefined;
  }
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  await run(KV, "readwrite", (s) => s.put(value, key));
}

export async function kvDelete(key: string): Promise<void> {
  await run(KV, "readwrite", (s) => s.delete(key));
}

/** Borra toda la bóveda (botón "Borrar mis datos de este celular"). */
export async function wipeVault(): Promise<void> {
  if (!isVaultAvailable()) return;
  await run(OUTBOX, "readwrite", (s) => s.clear());
  await run(KV, "readwrite", (s) => s.clear());
  notifyChange();
}

// ------------------------- PERSISTENCIA Y CUOTA -------------------------------

/** Pide al navegador que NO borre la bóveda cuando el celular tenga poco espacio. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export async function storageEstimate(): Promise<{ usedMB: number; quotaMB: number } | null> {
  try {
    const est = await navigator.storage?.estimate?.();
    if (!est) return null;
    return { usedMB: Math.round(((est.usage ?? 0) / 1048576) * 10) / 10, quotaMB: Math.round((est.quota ?? 0) / 1048576) };
  } catch {
    return null;
  }
}

// ------------------------------- EVENTOS --------------------------------------

const EVENT = "aleya:bandeja-cambio";

function notifyChange(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function onOutboxChange(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
