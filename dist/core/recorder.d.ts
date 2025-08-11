import type { eventWithTime } from '@rrweb/types';
export interface RecorderOptions {
    maskAllInputs?: boolean;
    emitCallback?: (event: eventWithTime) => void;
    debug?: boolean;
    uploadIntervalMs?: number;
}
export declare function startRecording(options?: RecorderOptions): void;
export declare function stopRecording(): void;
export declare function getBufferedEvents(): eventWithTime[];
