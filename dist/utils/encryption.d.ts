export declare function initEncryption(secret: string): Promise<void>;
export declare function encrypt(data: Uint8Array): Promise<Uint8Array>;
export declare function decrypt(data: Uint8Array): Promise<Uint8Array>;
