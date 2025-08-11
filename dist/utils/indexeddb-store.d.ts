export type RRWebEventStored = {
    id?: number;
    sessionId: string;
    userId?: string | null;
    timestamp: number;
    rrwebEvent: any;
};
export type SessionMeta = {
    sessionId: string;
    certificateId?: string | null;
    visitDate?: string;
    visitTime?: string;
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
export declare const DemoDB: {
    initDB(): Promise<void>;
    saveSessionMeta(meta: SessionMeta): Promise<void>;
    getSessionMeta(sessionId: string): Promise<SessionMeta | undefined>;
    listSessions(limit?: number): Promise<SessionMeta[]>;
    saveEvent(event: RRWebEventStored): Promise<number>;
    saveEventsBatch(events: RRWebEventStored[]): Promise<number[]>;
    getEventsBySession(sessionId: string): Promise<RRWebEventStored[]>;
    queryEvents(sessionId: string, filterFn: (e: RRWebEventStored) => boolean, limit?: number): Promise<RRWebEventStored[]>;
    saveAssets(assets: AssetStored[]): Promise<number[]>;
    getAssetsBySession(sessionId: string): Promise<AssetStored[]>;
    clearSession(sessionId: string): Promise<void>;
};
