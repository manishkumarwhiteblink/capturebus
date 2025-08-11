console.log('Happy developing ✨')

import { startRecording, stopRecording, getBufferedEvents } from './core/recorder';
import { getSessionCertificate } from './core/certificate';

export const SessionReplaySDK = {
    startRecording,
    stopRecording,
    getBufferedEvents,
    getSessionCertificate
};

// For UMD/global usage
if (typeof window !== 'undefined') {
    (window as any).SessionReplaySDK = SessionReplaySDK;
}

export { SessionRecordingSDK } from './SessionRecordingSDK';
export { AssetURLExtractor } from './AssetURLExtractor';
