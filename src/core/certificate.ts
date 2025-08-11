import { v4 as uuidv4 } from 'uuid';

let sessionId: string = '';
let sessionStartTime: number = 0;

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
    metadata?: Record<string, any>; // For custom user info
}

export function generateSessionId(): string {
    sessionId = uuidv4();
    sessionStartTime = Date.now();
    return sessionId;
}

export function getSessionCertificate(extraMetadata?: Record<string, any>): SessionCertificate {
    return {
        sessionId,
        startedAt: new Date(sessionStartTime).toISOString(),
        userAgent: navigator.userAgent,
        language: navigator.language,
        screen: {
            width: window.screen.width,
            height: window.screen.height
        },
        platform: navigator.platform,
        referrer: document.referrer,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        metadata: extraMetadata || {}
    };
}
