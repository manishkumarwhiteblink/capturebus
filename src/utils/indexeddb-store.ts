// indexeddb-store.ts
// Put in /src/lib or wherever you keep utilities.
// Lightweight IndexedDB wrapper for demo mode (rrweb events + metadata + assets).
// Usage: import { DemoDB } from './indexeddb-store'; await DemoDB.initDB();
/* eslint-disable @typescript-eslint/no-explicit-any */

export type RRWebEventStored = {
    id?: number;
    sessionId: string;
    userId?: string | null;
    timestamp: number;
    rrwebEvent: any; // full event object (keeps original shape)
};

export type SessionMeta = {
    sessionId: string;
    certificateId?: string | null;
    visitDate?: string; // ISO date
    visitTime?: string; // human readable or ISO time
    timeOnPageMs?: number;
    pageURL?: string;
    remoteIP?: string | null;
    geo?: string | null;
    browser?: string | null;
    os?: string | null;
    consentLanguage?: string | null;
    createdAt?: number;
    vendor?: string | null;
    age?: number | null;
    // other fields allowed
    [k: string]: any;
};

export type AssetStored = {
    id?: number;
    sessionId: string;
    url: string;
    originalURL?: string;
    type?: string;
    domain?: string;
    isCrossOrigin?: boolean;
    metadata?: Record<string, any>;
    capturedAt?: number;
};

const DB_NAME = 'rrweb_demo_v1';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';
const STORE_EVENTS = 'events';
const STORE_ASSETS = 'assets';
const STORE_HISTORY = 'history';

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (ev) => {
            const db = (ev.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
                const s = db.createObjectStore(STORE_SESSIONS, { keyPath: 'sessionId' });
                s.createIndex('by_certificate', 'certificateId', { unique: false });
                s.createIndex('by_createdAt', 'createdAt', { unique: false });
            }
            if (!db.objectStoreNames.contains(STORE_EVENTS)) {
                const s = db.createObjectStore(STORE_EVENTS, { keyPath: 'id', autoIncrement: true });
                s.createIndex('by_session', 'sessionId', { unique: false });
                s.createIndex('by_session_timestamp', ['sessionId', 'timestamp'], { unique: false });
            }
            if (!db.objectStoreNames.contains(STORE_ASSETS)) {
                const s = db.createObjectStore(STORE_ASSETS, { keyPath: 'id', autoIncrement: true });
                s.createIndex('by_session', 'sessionId', { unique: false });
            }
            if (!db.objectStoreNames.contains(STORE_HISTORY)) {
                db.createObjectStore(STORE_HISTORY, { keyPath: 'id', autoIncrement: true });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function promisifyRequest<T = any>(req: IDBRequest<T> | IDBTransaction): Promise<T> {
    // if a transaction was passed, wait for its complete
    if ('oncomplete' in req) {
        const tx = req as IDBTransaction;
        return new Promise((res, rej) => {
            tx.oncomplete = () => res(undefined as any);
            tx.onerror = () => rej(tx.error);
            tx.onabort = () => rej(tx.error);
        });
    }
    return new Promise((resolve, reject) => {
        (req as IDBRequest).onsuccess = () => resolve((req as IDBRequest).result);
        (req as IDBRequest).onerror = () => reject((req as IDBRequest).error);
    });
}

export const DemoDB = {
    async initDB(): Promise<void> {
        await openDB();
    },

    async saveSessionMeta(meta: SessionMeta): Promise<void> {
        const db = await openDB();
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        const store = tx.objectStore(STORE_SESSIONS);
        const now = Date.now();
        const toStore = { createdAt: now, ...meta };
        store.put(toStore);
        await promisifyRequest(tx);
    },

    async getSessionMeta(sessionId: string): Promise<SessionMeta | undefined> {
        const db = await openDB();
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const store = tx.objectStore(STORE_SESSIONS);
        const req = store.get(sessionId);
        return await promisifyRequest(req) as SessionMeta | undefined;
    },

    async listSessions(limit = 100): Promise<SessionMeta[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const store = tx.objectStore(STORE_SESSIONS);
        const idx = store.index ? store.index('by_createdAt') : null;
        const results: SessionMeta[] = [];
        return new Promise((resolve, reject) => {
            const cursorReq = (idx ?? store).openCursor(null, 'prev'); // newest first
            cursorReq.onsuccess = (ev) => {
                const cur = (ev.target as IDBRequest).result;
                if (!cur || results.length >= limit) {
                    resolve(results);
                    return;
                }
                results.push(cur.value);
                cur.continue();
            };
            cursorReq.onerror = () => reject(cursorReq.error);
        });
    },

    async saveEvent(event: RRWebEventStored): Promise<number> {
        const db = await openDB();
        const tx = db.transaction(STORE_EVENTS, 'readwrite');
        const store = tx.objectStore(STORE_EVENTS);
        const req = store.add(event);
        const id = await promisifyRequest<IDBValidKey>(req) as number;
        await promisifyRequest(tx);
        return id;
    },

    async saveEventsBatch(events: RRWebEventStored[]): Promise<number[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_EVENTS, 'readwrite');
        const store = tx.objectStore(STORE_EVENTS);
        const ids: number[] = [];
        for (const ev of events) {
            const req = store.add(ev);
            // eslint-disable-next-line no-await-in-loop
            const id = await promisifyRequest<IDBValidKey>(req) as number;
            ids.push(id);
        }
        await promisifyRequest(tx);
        return ids;
    },

    async getEventsBySession(sessionId: string): Promise<RRWebEventStored[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_EVENTS, 'readonly');
        const store = tx.objectStore(STORE_EVENTS);
        const index = store.index('by_session');
        const range = IDBKeyRange.only(sessionId);
        const results: RRWebEventStored[] = [];
        return new Promise((resolve, reject) => {
            const cursorReq = index.openCursor(range);
            cursorReq.onsuccess = (ev) => {
                const cur = (ev.target as IDBRequest).result;
                if (!cur) {
                    // sort by timestamp ascending before return
                    results.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
                    resolve(results);
                    return;
                }
                results.push(cur.value);
                cur.continue();
            };
            cursorReq.onerror = () => reject(cursorReq.error);
        });
    },

    async queryEvents(sessionId: string, filterFn: (e: RRWebEventStored) => boolean, limit = 1000) {
        const all = await this.getEventsBySession(sessionId);
        return all.filter(filterFn).slice(0, limit);
    },

    async saveAssets(assets: AssetStored[]): Promise<number[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_ASSETS, 'readwrite');
        const store = tx.objectStore(STORE_ASSETS);
        const ids: number[] = [];
        for (const a of assets) {
            const req = store.add(a);
            // eslint-disable-next-line no-await-in-loop
            const id = await promisifyRequest<IDBValidKey>(req) as number;
            ids.push(id);
        }
        await promisifyRequest(tx);
        return ids;
    },

    async getAssetsBySession(sessionId: string): Promise<AssetStored[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_ASSETS, 'readonly');
        const store = tx.objectStore(STORE_ASSETS);
        const index = store.index('by_session');
        const range = IDBKeyRange.only(sessionId);
        const results: AssetStored[] = [];
        return new Promise((resolve, reject) => {
            const cursorReq = index.openCursor(range);
            cursorReq.onsuccess = (ev) => {
                const cur = (ev.target as IDBRequest).result;
                if (!cur) {
                    resolve(results);
                    return;
                }
                results.push(cur.value);
                cur.continue();
            };
            cursorReq.onerror = () => reject(cursorReq.error);
        });
    },

    async clearSession(sessionId: string): Promise<void> {
        const db = await openDB();
        const tx = db.transaction([STORE_EVENTS, STORE_ASSETS, STORE_SESSIONS], 'readwrite');
        const eStore = tx.objectStore(STORE_EVENTS);
        const aStore = tx.objectStore(STORE_ASSETS);
        const sStore = tx.objectStore(STORE_SESSIONS);
        // delete events by cursor
        const index = eStore.index('by_session');
        const range = IDBKeyRange.only(sessionId);
        return new Promise((resolve, reject) => {
            const curReq = index.openCursor(range);
            curReq.onsuccess = async (ev) => {
                const cur = (ev.target as IDBRequest).result;
                if (!cur) {
                    // delete assets and session meta
                    const aIndex = aStore.index('by_session');
                    const aCurReq = aIndex.openCursor(range);
                    aCurReq.onsuccess = (ev2) => {
                        const c2 = (ev2.target as IDBRequest).result;
                        if (!c2) {
                            sStore.delete(sessionId);
                            tx.oncomplete = () => resolve();
                            tx.onerror = () => reject(tx.error);
                            return;
                        }
                        c2.delete();
                        c2.continue();
                    };
                    aCurReq.onerror = () => reject(aCurReq.error);
                    return;
                }
                cur.delete();
                cur.continue();
            };
            curReq.onerror = () => reject(curReq.error);
        });
    }
};
