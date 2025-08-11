import type { DBSchema } from 'idb';
interface SessionDB extends DBSchema {
    events: {
        key: number;
        value: Event;
    };
}
export declare function getDB(): Promise<import("idb").IDBPDatabase<SessionDB>>;
export declare function saveEvent(event: Event): Promise<void>;
export declare function getAllEvents(): Promise<Event[]>;
export declare function clearEvents(): Promise<void>;
export {};
