interface AssetURLExtractorOptions {
    baseURL?: string;
    serverEndpoint?: string;
    includeCrossOrigin?: boolean;
}
interface ElementInfo {
    tagName: string;
    className: string;
    id: string;
    attributes: Record<string, string>;
}
interface AssetMetadata {
    size?: number;
    duration?: number;
    startTime?: number;
    [key: string]: any;
}
interface AssetObject {
    url: string;
    originalURL: string;
    type: string;
    domain: string;
    isCrossOrigin: boolean;
    element: ElementInfo | null;
    parent: string | null;
    metadata: AssetMetadata;
    timestamp: number;
}
interface AssetData {
    images: AssetObject[];
    scripts: AssetObject[];
    stylesheets: AssetObject[];
    fonts: AssetObject[];
    media: AssetObject[];
    cssResources: AssetObject[];
    performanceAssets: AssetObject[];
    manifest: AssetObject[];
}
interface AssetSummary {
    totalAssets: number;
    byType: Record<string, number>;
}
interface ExtractedAssets {
    summary: AssetSummary;
    assets: AssetObject[];
    categorized: AssetData;
}
interface ServerPayloadOptions {
    downloadCrossOrigin?: boolean;
    preserveStructure?: boolean;
    includeMetadata?: boolean;
    isDynamic?: boolean;
}
interface ServerPayloadMetadata {
    sourceURL: string;
    userAgent: string;
    timestamp: number;
    totalAssets: number;
}
interface ServerPayload {
    assets: Pick<AssetObject, 'url' | 'type' | 'domain' | 'isCrossOrigin'>[];
    metadata: ServerPayloadMetadata;
    options: ServerPayloadOptions;
}
interface ServerResponse {
    success: boolean;
    message?: string;
    downloadId?: string;
    [key: string]: any;
}
interface ExtractAndSendResult {
    extracted: ExtractedAssets;
    serverResponse: ServerResponse;
}
declare class AssetURLExtractor {
    private baseURL;
    private serverEndpoint;
    private includeCrossOrigin;
    private assets;
    constructor(options?: AssetURLExtractorOptions);
    extractAllAssets(): Promise<ExtractedAssets>;
    getImageAssets(): AssetObject[];
    getScriptAssets(): AssetObject[];
    getStylesheetAssets(): AssetObject[];
    getFontAssets(): AssetObject[];
    getMediaAssets(): AssetObject[];
    getCSSResourceURLs(): Promise<AssetObject[]>;
    getPerformanceAssets(): AssetObject[];
    getManifestAssets(): AssetObject[];
    createAssetObject(url: string, type: string, element?: Element | CSSRule | null, parent?: string | null, metadata?: AssetMetadata): AssetObject;
    getElementInfo(element: Element | CSSRule): ElementInfo | null;
    parseSrcSet(srcset: string): string[];
    extractImportsFromCSS(cssText: string): string[];
    extractURLsFromCSSRule(rule: CSSRule): string[];
    extractURLsFromCSSText(cssText: string): string[];
    resolveURL(url: string): string;
    isCrossOrigin(url: string): boolean;
    isAssetURL(url: string): boolean;
    flattenAndDeduplicateURLs(assetData: AssetData): AssetObject[];
    categorizeAssets(assets: AssetObject[]): Record<string, number>;
    sendAssetsToServer(assets: AssetObject[], options?: ServerPayloadOptions): Promise<ServerResponse>;
    extractAndSendAssets(options?: ServerPayloadOptions): Promise<ExtractAndSendResult>;
}
interface DynamicAssetMonitorOptions extends AssetURLExtractorOptions {
    onNewAssets?: (assets: AssetObject[]) => Promise<void>;
}
declare class DynamicAssetMonitor extends AssetURLExtractor {
    private monitoredAssets;
    private performanceObserver?;
    private mutationObserver?;
    private onNewAssetsCallback;
    constructor(options?: DynamicAssetMonitorOptions);
    private setupMonitoring;
    private extractAssetsFromElement;
    onNewAssets(assets: AssetObject[]): Promise<void>;
    disconnect(): void;
}
declare global {
    interface Window {
        AssetURLExtractor: typeof AssetURLExtractor;
        DynamicAssetMonitor: typeof DynamicAssetMonitor;
    }
}
export type { AssetURLExtractorOptions, ElementInfo, AssetMetadata, AssetObject, AssetData, AssetSummary, ExtractedAssets, ServerPayloadOptions, ServerPayloadMetadata, ServerPayload, ServerResponse, ExtractAndSendResult, DynamicAssetMonitorOptions, AssetURLExtractor };
