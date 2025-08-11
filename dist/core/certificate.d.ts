export interface SessionCertificate {
    sessionId: string;
    startedAt: string;
    userAgent: string;
    language: string;
    screen: {
        width: number;
        height: number;
    };
    platform: string;
    referrer: string;
    timezone: string;
    metadata?: Record<string, any>;
}
export declare function generateSessionId(): string;
export declare function getSessionCertificate(extraMetadata?: Record<string, any>): SessionCertificate;
