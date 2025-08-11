import { getAllEvents, clearEvents } from '../storage/indexedDB';
import { getSessionCertificate } from '../core/certificate';
import { compressEvents } from '../utils/compression';

const DEFAULT_UPLOAD_URL = '/api/session-replay';

export async function uploadEvents(url = DEFAULT_UPLOAD_URL) {
    const events = await getAllEvents();
    if (events.length === 0) return;

    const payload = {
        certificate: getSessionCertificate(),
        events,
    };
    console.log('payload', payload);
    const compressed = compressEvents(payload);
    const blob = new Blob([compressed], { type: 'text/plain' });
    console.log('blob', blob);

    const tryUpload = async () => {
        const success = navigator.sendBeacon?.(url, blob);
        if (!success) {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body: blob,
                keepalive: true,
            });
            if (!res.ok) throw new Error(`Server responded with ${res.status}`);
        }

        await clearEvents();
        console.log(`[SessionReplaySDK] Uploaded ${events.length} events`);
    };

    await retryWithBackoff(tryUpload);
}

let retryCount = 0;
const MAX_RETRIES = 5;
const BASE_DELAY = 2000; // ms

async function retryWithBackoff(fn: () => Promise<void>) {
    while (retryCount < MAX_RETRIES) {
        try {
            await fn();
            retryCount = 0; // reset on success
            return;
        } catch (err) {
            const delay = BASE_DELAY * Math.pow(2, retryCount); // 2s, 4s, 8s...
            console.warn(`[SessionReplaySDK] Retry #${retryCount + 1} in ${delay}ms`);
            await new Promise(res => setTimeout(res, delay));
            retryCount++;
        }
    }

    console.error("[SessionReplaySDK] Max upload retries reached.");
}
