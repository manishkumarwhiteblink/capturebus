// Type definitions for session recording SDK
import {SessionReplaySDK} from "./index";
import  {record} from "rrweb";
import { v4 as uuid } from 'uuid';
import type {
    listenerHandler
} from '@rrweb/types';
import {DemoDB} from "./utils/indexeddb-store";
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

interface AssetSelector {
    attr: string;
    types: string[];
}

// RRWeb type definitions (minimal interface)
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

class SessionRecordingSDK {
    private config: Required<SessionRecordingConfig>;
    private rrweb: RRWebAPI | null = null;
    private stopRecording: listenerHandler | undefined = undefined;
    private assetQueue: AssetObject[] = [];
    private processedAssets: Set<string> = new Set();
    private assetBatchTimer: NodeJS.Timeout | null = null;
    private performanceObserver: PerformanceObserver | null = null;
    private mutationObserver: MutationObserver | null = null;
    private startTime: number = Date.now();

    constructor(options: SessionRecordingConfig = {}) {
        this.config = {
            apiEndpoint: options.apiEndpoint || '/api/session-recording',
            assetEndpoint: options.assetEndpoint || '/api/preserve-assets',
            sessionId: options.sessionId || this.generateSessionId(),
            userId: options.userId || null,
            preserveAssets: options.preserveAssets !== false,
            assetBatchSize: options.assetBatchSize || 20,
            assetBatchDelay: options.assetBatchDelay || 5000,
            includeInlineStyles: options.includeInlineStyles !== false,
            includeCrossOrigin: options.includeCrossOrigin !== false,
        };

        this.init();
    }

    private async init(): Promise<void> {
        await DemoDB.initDB();

        const { remoteIP, geo } = await this.fetchIPAndGeo();
        const { text } = this.getConsentFromAttribute();
        await DemoDB.saveSessionMeta({
            sessionId: this.config.sessionId,
            certificateId: this.config.sessionId,
            visitDate: new Date().toISOString().slice(0, 10),
            visitTime: new Date().toLocaleTimeString(),
            timeOnPageMs: 0,
            pageURL: window.location.href,
            remoteIP: remoteIP,
            geo: geo,
            browser: navigator.userAgent,
            os: navigator.platform,
            consentLanguage: text || "Not detected",
            vendor: "CD Disability v1.0"
        });
        await this.initializeRRWeb();

        if (this.config.preserveAssets) {
            // await this.preserveInitialAssets();
            // this.startDynamicAssetMonitoring();
        }

        console.log(`🎬 Session recording started: ${this.config.sessionId}`);
    }

    private async initializeRRWeb(): Promise<void> {

        if (!record || typeof record !== 'function') {
            throw new Error('RRWeb record function not available');
        }

        // Start recording with rrweb
        this.stopRecording = record({
            emit: (event: RRWebEvent) => {
                this.handleRRWebEvent(event);
            },
            recordCanvas: true,
            collectFonts: true,
            inlineStylesheet: this.config.includeInlineStyles
        });
    }
    private async preserveInitialAssets(): Promise<void> {
        try {
            console.log('🔍 Scanning initial assets...');

            const assetExtractor = new AssetURLExtractor({
                includeCrossOrigin: this.config.includeCrossOrigin
            });

            const extractedData: ExtractedAssetData = await assetExtractor.extractAllAssets();
            console.log(`📊 Found ${extractedData.assets.length} initial assets`);

            // Add session context to assets
            const assetsWithContext: AssetObject[] = extractedData.assets.map(asset => ({
                ...asset,
                sessionId: this.config.sessionId,
                captureTime: Date.now(),
                pageURL: window.location.href,
                isInitial: true
            }));

            await this.queueAssetsForPreservation(assetsWithContext);

        } catch (error) {
            console.error('❌ Failed to preserve initial assets:', error);
        }
    }

    private startDynamicAssetMonitoring(): void {
        // Monitor performance entries for new resources
        this.performanceObserver = new PerformanceObserver((list: PerformanceObserverEntryList) => {
            const newAssets: AssetObject[] = [];

            list.getEntries().forEach((entry: PerformanceEntry) => {
                const resourceEntry = entry as PerformanceResourceTiming;

                if (this.isAssetURL(entry.name) && !this.processedAssets.has(entry.name)) {
                    this.processedAssets.add(entry.name);

                    newAssets.push({
                        url: entry.name,
                        originalURL: entry.name,
                        type: `dynamic-${resourceEntry.initiatorType}`,
                        domain: new URL(entry.name).hostname,
                        isCrossOrigin: this.isCrossOrigin(entry.name),
                        sessionId: this.config.sessionId,
                        captureTime: Date.now(),
                        pageURL: window.location.href,
                        isInitial: false,
                        performanceData: {
                            duration: resourceEntry.duration,
                            transferSize: resourceEntry.transferSize,
                            startTime: resourceEntry.startTime
                        }
                    });
                }
            });

            if (newAssets.length > 0) {
                console.log(`🔄 Found ${newAssets.length} dynamic assets`);
                this.queueAssetsForPreservation(newAssets);
            }
        });

        this.performanceObserver.observe({ entryTypes: ['resource'] });

        // Monitor DOM mutations for new asset elements
        this.mutationObserver = new MutationObserver((mutations: MutationRecord[]) => {
            const newAssets: AssetObject[] = [];

            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const element = node as Element;
                        const assets = this.extractAssetsFromElement(element);
                        assets.forEach(asset => {
                            if (!this.processedAssets.has(asset.url)) {
                                this.processedAssets.add(asset.url);
                                newAssets.push({
                                    ...asset,
                                    sessionId: this.config.sessionId,
                                    captureTime: Date.now(),
                                    pageURL: window.location.href,
                                    isInitial: false
                                });
                            }
                        });
                    }
                });
            });

            if (newAssets.length > 0) {
                this.queueAssetsForPreservation(newAssets);
            }
        });

        this.mutationObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    private async queueAssetsForPreservation(assets: AssetObject[]): Promise<void> {
        this.assetQueue.push(...assets);

        // Batch process assets to avoid overwhelming the server
        if (this.assetBatchTimer) {
            clearTimeout(this.assetBatchTimer);
        }

        this.assetBatchTimer = setTimeout(() => {
            this.processBatchedAssets();
        }, this.config.assetBatchDelay);

        // If queue is large, process immediately
        if (this.assetQueue.length >= this.config.assetBatchSize) {
            if (this.assetBatchTimer) {
                clearTimeout(this.assetBatchTimer);
            }
            this.processBatchedAssets();
        }
    }

    private async processBatchedAssets(): Promise<void> {
        if (this.assetQueue.length === 0) return;

        const batch = this.assetQueue.splice(0, this.config.assetBatchSize);

        try {
            console.log(`📤 Sending ${batch.length} assets for preservation...`);

            const payload: AssetPreservationPayload = {
                sessionId: this.config.sessionId,
                userId: this.config.userId,
                assets: batch,
                metadata: {
                    userAgent: navigator.userAgent,
                    viewport: {
                        width: window.innerWidth,
                        height: window.innerHeight
                    },
                    timestamp: Date.now(),
                    pageTitle: document.title
                }
            };

            // const response = await fetch(this.config.assetEndpoint, {
            //     method: 'POST',
            //     headers: {
            //         'Content-Type': 'application/json',
            //     },
            //     body: JSON.stringify(payload)
            // });
            //
            // if (!response.ok) {
            //     throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
            // }

            // const result: AssetPreservationResponse = await response.json();
            console.log(`✅ ${batch.length} assets queued for preservation`);

            // Continue processing remaining assets
            if (this.assetQueue.length > 0) {
                setTimeout(() => this.processBatchedAssets(), 1000);
            }

        } catch (error) {
            console.error('❌ Failed to send assets for preservation:', error);
            // Re-queue failed assets for retry
            this.assetQueue.unshift(...batch);
        }
    }

    private handleRRWebEvent(event: RRWebEvent): void {
        // Add session context to rrweb events
        const enrichedEvent: RRWebEvent = {
            ...event,
            sessionId: this.config.sessionId,
            userId: this.config.userId
        };

        // Send to your recording storage
        this.sendRecordingEvent(enrichedEvent);
    }

    private async sendRecordingEvent(event: RRWebEvent): Promise<void> {
        try {
            // await fetch(this.config.apiEndpoint, {
            //     method: 'POST',
            //     headers: {
            //         'Content-Type': 'application/json',
            //     },
            //     body: JSON.stringify(event)
            // });
            const enrichedEvent = {...event, sessionId: this.config.sessionId, userId: this.config.userId};
            await DemoDB.saveEvent({
                sessionId: enrichedEvent.sessionId!,
                userId: enrichedEvent.userId ?? null,
                timestamp: enrichedEvent.timestamp || Date.now(),
                rrwebEvent: enrichedEvent
            });
        } catch (error) {
            console.error('Failed to send recording event:', error);
            // Implement retry logic or local storage fallback
        }
    }

    private extractAssetsFromElement(element: Element): AssetObject[] {
        const assets: AssetObject[] = [];

        // Check for various asset attributes
        const assetSelectors: AssetSelector[] = [
            { attr: 'src', types: ['img', 'script', 'iframe', 'video', 'audio', 'source'] },
            { attr: 'href', types: ['link'] },
            { attr: 'poster', types: ['video'] }
        ];

        assetSelectors.forEach(({ attr, types }) => {
            const tagName = element.tagName?.toLowerCase();
            if (types.includes(tagName) && element.hasAttribute(attr)) {
                const attrValue = element.getAttribute(attr);
                if (attrValue) {
                    assets.push({
                        url: this.resolveURL(attrValue),
                        originalURL: attrValue,
                        type: tagName,
                        domain: new URL(this.resolveURL(attrValue)).hostname,
                        isCrossOrigin: this.isCrossOrigin(this.resolveURL(attrValue))
                    });
                }
            }
        });

        // Check child elements
        if (element.querySelectorAll) {
            const childAssets = element.querySelectorAll('[src], [href]:not(a), [poster]');
            childAssets.forEach(child => {
                const url = child.getAttribute('src') ||
                    child.getAttribute('href') ||
                    child.getAttribute('poster');

                if (url && this.isAssetURL(url)) {
                    const resolvedUrl = this.resolveURL(url);
                    assets.push({
                        url: resolvedUrl,
                        originalURL: url,
                        type: child.tagName.toLowerCase(),
                        domain: new URL(resolvedUrl).hostname,
                        isCrossOrigin: this.isCrossOrigin(resolvedUrl)
                    });
                }
            });
        }

        return assets;
    }

    private resolveURL(url: string): string {
        try {
            return new URL(url, window.location.href).href;
        } catch (e) {
            return url;
        }
    }

    private isCrossOrigin(url: string): boolean {
        try {
            return new URL(url).origin !== window.location.origin;
        } catch (e) {
            return false;
        }
    }

    private isAssetURL(url: string): boolean {
        const assetExtensions = [
            '.css', '.js', '.mjs',
            '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.avif',
            '.woff', '.woff2', '.ttf', '.otf', '.eot',
            '.mp4', '.webm', '.ogg', '.mp3', '.wav', '.flac',
            '.json', '.xml'
        ];

        try {
            const urlPath = new URL(url, window.location.href).pathname.toLowerCase();
            return assetExtensions.some(ext => urlPath.includes(ext)) ||
                url.includes('chunk') || // Common for bundled assets
                url.includes('.min.'); // Minified files
        } catch (e) {
            return false;
        }
    }

    private generateSessionId(): string {
        return uuid().replace(/-/g, '');
    }

    // Public method to stop recording and cleanup
    public stop(): void {
        console.log('🛑 Stopping session recording...');

        if (this.stopRecording) {
            this.stopRecording();
            this.stopRecording = undefined;
        }

        if (this.performanceObserver) {
            this.performanceObserver.disconnect();
            this.performanceObserver = null;
        }

        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
            this.mutationObserver = null;
        }

        if (this.assetBatchTimer) {
            clearTimeout(this.assetBatchTimer);
            this.assetBatchTimer = null;
        }

        // Process any remaining assets
        if (this.assetQueue.length > 0) {
            this.processBatchedAssets();
        }

        console.log('✅ Session recording stopped');
    }

    // Public method to get session info
    public getSessionInfo(): SessionInfo {
        return {
            sessionId: this.config.sessionId,
            userId: this.config.userId,
            startTime: this.startTime,
            assetsPreserved: this.processedAssets.size,
            isRecording: !!this.stopRecording
        };
    }

    private async fetchIPAndGeo() {
        try {
            const res = await fetch("https://ipwho.is/");
            const data = await res.json();
            return {
                remoteIP: data.ip || null,
                geo: data.city && data.country ? `${data.city}, ${data.country}` : null
            };
        } catch (err) {
            console.error("Failed to fetch IP/Geo:", err);
            return { remoteIP: null, geo: null };
        }
    }
    private getConsentFromAttribute() {
        const el = document.querySelector("[data-my-sdk-consent], [data-my-sdk-consent-text]");
        if (!el) return { text: null, lang: null };

        const text = el.textContent || (el as HTMLElement).innerText || null;
        const lang = el.getAttribute("data-my-sdk-consent-lang") || document.documentElement.lang || navigator.language;

        return { text, lang };
    }

}

// Asset URL Extractor (simplified version for SDK)
class AssetURLExtractor {
    private includeCrossOrigin: boolean;

    constructor(options: AssetExtractorOptions = {}) {
        this.includeCrossOrigin = options.includeCrossOrigin || false;
    }

    public async extractAllAssets(): Promise<ExtractedAssetData> {
        const assets: AssetObject[] = [];

        // Extract from DOM
        assets.push(...this.getImageAssets());
        assets.push(...this.getScriptAssets());
        assets.push(...this.getStylesheetAssets());
        assets.push(...this.getMediaAssets());
        assets.push(...this.getIconAssets());

        // Extract from CSS
        assets.push(...await this.getCSSResourceURLs());

        // Extract from Performance API
        assets.push(...this.getPerformanceAssets());

        return {
            assets: this.deduplicateAssets(assets),
            summary: {
                totalAssets: assets.length
            }
        };
    }

    private getImageAssets(): AssetObject[] {
        const assets: AssetObject[] = [];
        document.querySelectorAll('img[src]').forEach(img => {
            const element = img as HTMLImageElement;
            assets.push(this.createAssetObject(element.src, 'image'));
        });
        return assets;
    }

    private getScriptAssets(): AssetObject[] {
        const assets: AssetObject[] = [];
        document.querySelectorAll('script[src]').forEach(script => {
            const element = script as HTMLScriptElement;
            assets.push(this.createAssetObject(element.src, 'script'));
        });
        return assets;
    }

    private getStylesheetAssets(): AssetObject[] {
        const assets: AssetObject[] = [];
        document.querySelectorAll('link[rel="stylesheet"][href]').forEach(link => {
            const element = link as HTMLLinkElement;
            assets.push(this.createAssetObject(element.href, 'stylesheet'));
        });
        return assets;
    }

    private getMediaAssets(): AssetObject[] {
        const assets: AssetObject[] = [];
        document.querySelectorAll('video[src], video[poster], audio[src]').forEach(media => {
            const element = media as HTMLVideoElement | HTMLAudioElement;

            if (element.src) {
                assets.push(this.createAssetObject(element.src, element.tagName.toLowerCase()));
            }

            if ('poster' in element && element.poster) {
                assets.push(this.createAssetObject(element.poster, 'video-poster'));
            }
        });
        return assets;
    }

    private getIconAssets(): AssetObject[] {
        const assets: AssetObject[] = [];
        document.querySelectorAll('link[rel*="icon"][href]').forEach(link => {
            const element = link as HTMLLinkElement;
            assets.push(this.createAssetObject(element.href, 'icon'));
        });
        return assets;
    }

    private async getCSSResourceURLs(): Promise<AssetObject[]> {
        const assets: AssetObject[] = [];

        for (const sheet of Array.from(document.styleSheets)) {
            try {
                const rules = sheet.cssRules || (sheet as any).rules;
                if (rules) {
                    for (const rule of Array.from(rules)) {
                        const urls = this.extractURLsFromCSSRule(rule as CSSStyleRule);
                        urls.forEach(url => {
                            assets.push(this.createAssetObject(url, 'css-resource'));
                        });
                    }
                }
            } catch (e) {
                // Cross-origin stylesheet
                continue;
            }
        }

        return assets;
    }

    private getPerformanceAssets(): AssetObject[] {
        const assets: AssetObject[] = [];
        const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];

        entries.forEach(entry => {
            if (this.isAssetURL(entry.name)) {
                assets.push(this.createAssetObject(entry.name, `performance-${entry.initiatorType}`));
            }
        });

        return assets;
    }

    private extractURLsFromCSSRule(rule: CSSStyleRule): string[] {
        const urls: string[] = [];
        const cssText = rule.cssText || '';
        const urlMatches = cssText.match(/url\(['"]?([^'")]+)['"]?\)/g) || [];

        urlMatches.forEach(match => {
            const url = match.replace(/url\(['"]?([^'")]+)['"]?\)/, '$1');
            if (url && !url.startsWith('data:')) {
                urls.push(url);
            }
        });

        return urls;
    }

    private createAssetObject(url: string, type: string): AssetObject {
        const absoluteURL = this.resolveURL(url);
        return {
            url: absoluteURL,
            originalURL: url,
            type: type,
            domain: new URL(absoluteURL).hostname,
            isCrossOrigin: this.isCrossOrigin(absoluteURL)
        };
    }

    private resolveURL(url: string): string {
        try {
            return new URL(url, window.location.href).href;
        } catch (e) {
            return url;
        }
    }

    private isCrossOrigin(url: string): boolean {
        try {
            return new URL(url).origin !== window.location.origin;
        } catch (e) {
            return false;
        }
    }

    private isAssetURL(url: string): boolean {
        const extensions = ['.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.woff', '.woff2', '.mp4', '.webm'];
        try {
            const path = new URL(url, window.location.href).pathname.toLowerCase();
            return extensions.some(ext => path.includes(ext));
        } catch (e) {
            return false;
        }
    }

    private deduplicateAssets(assets: AssetObject[]): AssetObject[] {
        const seen = new Set<string>();
        return assets.filter(asset => {
            if (seen.has(asset.url)) return false;
            seen.add(asset.url);
            return true;
        });
    }
}
export {
    SessionRecordingSDK,
    AssetURLExtractor,
    type SessionRecordingConfig,
    type SessionInfo,
    type AssetObject,
    type ExtractedAssetData,
    type AssetPreservationPayload,
    type AssetPreservationResponse,
    type RRWebEvent,
    type RRWebAPI
};

if (typeof window !== 'undefined') {
    (window as any).SessionRecordingSDK = SessionRecordingSDK;
}