import { compressToUTF16, decompressFromUTF16 } from 'lz-string';

export function compressEvents(events: any): string {
    return compressToUTF16(JSON.stringify(events));
}

export function decompressEvents(data: string): any {
    return JSON.parse(decompressFromUTF16(data) || '[]');
}
