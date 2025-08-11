import { openDB } from 'idb';
import type { DBSchema } from 'idb';
import {eventWithTime} from "@rrweb/types";

interface SessionDB extends DBSchema {
    events: {
        key: number;
        value: eventWithTime;
    };
}

const DB_NAME = 'session-replay-db';
const STORE_NAME = 'events';

export async function getDB() {
    return openDB<SessionDB>(DB_NAME, 1, {
        upgrade(db) {
            db.createObjectStore(STORE_NAME, {
                keyPath: 'timestamp', // assumes event.timestamp exists
            });
        },
    });
}

export async function saveEvent(event: eventWithTime): Promise<void> {
    const db = await getDB();
    await db.put(STORE_NAME, event);
}

export async function getAllEvents(): Promise<eventWithTime[]> {
    const db = await getDB();
    return db.getAll(STORE_NAME);
}

export async function clearEvents() {
    const db = await getDB();
    return db.clear(STORE_NAME);
}
