interface ViewportDimensions {
    width: number;
    height: number;
}
interface PerformanceData {
    duration: number;
    transferSize: number;
    startTime: number;
}
interface AssetMetadata {
    userAgent: string;
    viewport: ViewportDimensions;
    timestamp: number;
    pageTitle: string;
}
interface AssetObject {
    url: string;
    originalURL: string;
    type: string;
    domain: string;
    isCrossOrigin: boolean;
    sessionId?: string;
    captureTime?: number;
    pageURL?: string;
    isInitial?: boolean;
    performanceData?: PerformanceData;
    element?: ElementInfo | null;
    parent?: string | null;
    metadata?: Record<string, any>;
}
interface ElementInfo {
    tagName: string;
    className: string;
    id: string;
    attributes: Record<string, string>;
}
interface ExtractedAssetData {
    assets: AssetObject[];
    summary: {
        totalAssets: number;
        byType?: Record<string, number>;
    };
}
interface AssetPreservationPayload {
    sessionId: string;
    userId: string | null;
    assets: AssetObject[];
    metadata: AssetMetadata;
}
interface AssetPreservationResponse {
    success: boolean;
    preserved: PreservedAsset[];
}
interface PreservedAsset {
    originalUrl: string;
    hash?: string;
    storagePath?: string;
    status: 'preserved' | 'failed';
    error?: string;
}
interface SessionRecordingConfig {
    apiEndpoint?: string;
    assetEndpoint?: string;
    sessionId?: string;
    userId?: string | null;
    preserveAssets?: boolean;
    assetBatchSize?: number;
    assetBatchDelay?: number;
    includeInlineStyles?: boolean;
    includeCrossOrigin?: boolean;
}
interface SessionInfo {
    sessionId: string;
    userId: string | null;
    startTime?: number;
    assetsPreserved: number;
    isRecording: boolean;
}
interface RRWebEvent {
    type: number;
    data: any;
    timestamp: number;
    sessionId?: string;
    userId?: string | null;
}
interface AssetExtractorOptions {
    includeCrossOrigin?: boolean;
}
interface RRWebStopFn {
    (): void;
}
interface RRWebRecordOptions {
    emit: (event: RRWebEvent) => void;
    recordCanvas?: boolean;
    collectFonts?: boolean;
    inlineStylesheet?: boolean;
}
interface RRWebAPI {
    record: (options: RRWebRecordOptions) => RRWebStopFn;
}
declare global {
    interface Window {
        rrweb?: RRWebAPI;
    }
    const rrweb: RRWebAPI | undefined;
}
declare class SessionRecordingSDK {
    private config;
    private rrweb;
    private stopRecording;
    private assetQueue;
    private processedAssets;
    private assetBatchTimer;
    private performanceObserver;
    private mutationObserver;
    private startTime;
    constructor(options?: SessionRecordingConfig);
    private init;
    private initializeRRWeb;
    private preserveInitialAssets;
    private startDynamicAssetMonitoring;
    private queueAssetsForPreservation;
    private processBatchedAssets;
    private handleRRWebEvent;
    private sendRecordingEvent;
    private extractAssetsFromElement;
    private resolveURL;
    private isCrossOrigin;
    private isAssetURL;
    private generateSessionId;
    stop(): void;
    getSessionInfo(): SessionInfo;
    private fetchIPAndGeo;
    private getConsentFromAttribute;
}
declare class AssetURLExtractor {
    private includeCrossOrigin;
    constructor(options?: AssetExtractorOptions);
    extractAllAssets(): Promise<ExtractedAssetData>;
    private getImageAssets;
    private getScriptAssets;
    private getStylesheetAssets;
    private getMediaAssets;
    private getIconAssets;
    private getCSSResourceURLs;
    private getPerformanceAssets;
    private extractURLsFromCSSRule;
    private createAssetObject;
    private resolveURL;
    private isCrossOrigin;
    private isAssetURL;
    private deduplicateAssets;
}
export { SessionRecordingSDK, AssetURLExtractor, type SessionRecordingConfig, type SessionInfo, type AssetObject, type ExtractedAssetData, type AssetPreservationPayload, type AssetPreservationResponse, type RRWebEvent, type RRWebAPI };
