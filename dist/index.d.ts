import { startRecording, stopRecording, getBufferedEvents } from './core/recorder';
import { getSessionCertificate } from './core/certificate';
export declare const SessionReplaySDK: {
    startRecording: typeof startRecording;
    stopRecording: typeof stopRecording;
    getBufferedEvents: typeof getBufferedEvents;
    getSessionCertificate: typeof getSessionCertificate;
};
export { SessionRecordingSDK } from './SessionRecordingSDK';
export { AssetURLExtractor } from './AssetURLExtractor';
