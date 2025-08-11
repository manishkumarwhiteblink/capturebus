import { record } from 'rrweb';
import type {
    eventWithTime,
    listenerHandler
} from '@rrweb/types';
import {generateSessionId} from "./certificate";
import {saveEvent} from "../utils/indexedDB";
import { uploadEvents } from '../uploader/uploader';


let stopFn: listenerHandler | undefined = undefined;
let eventsBuffer: eventWithTime[] = [];


export interface RecorderOptions {
    maskAllInputs?: boolean;
    emitCallback?: (event: eventWithTime) => void;
    debug?: boolean;
    uploadIntervalMs?: number;
}

let uploadIntervalId: any = null;

export function startRecording(options: RecorderOptions = {}) {
    generateSessionId();
    const {
        maskAllInputs = false,
        emitCallback,
        debug = false
    } = options;

    eventsBuffer = [];
    stopFn = record({
        emit(event) {
            if (debug) console.log("Captured event:", event);

            eventsBuffer.push(event);
            saveEvent(event);

            if (emitCallback) emitCallback(event);
        },
        maskInputOptions: maskAllInputs
            ? {
                password: true,
                email: true,
                number: true,
                textarea: true,
                text: true,
            }
            : {},
    });

    if (debug) {
        console.log("[SessionReplaySDK] Recording started");
    }
}

export function stopRecording() {
    if (stopFn) {
        stopFn();
        stopFn = undefined;
        console.log("[SessionReplaySDK] Recording stopped");
    }
}

export function getBufferedEvents(): eventWithTime[] {
    return eventsBuffer;
}
