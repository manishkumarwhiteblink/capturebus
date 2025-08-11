import type { DBSchema } from 'idb';
import { eventWithTime } from "@rrweb/types";
interface SessionDB extends DBSchema {
    events: {
        key: number;
        value: eventWithTime;
    };
}
export declare function getDB(): Promise<import("idb").IDBPDatabase<SessionDB>>;
export declare function saveEvent(event: eventWithTime): Promise<void>;
export declare function getAllEvents(): Promise<eventWithTime[]>;
export declare function clearEvents(): Promise<void>;
export {};
