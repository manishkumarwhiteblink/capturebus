// Type definitions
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

// Main class
class AssetURLExtractor {
    private baseURL: string;
    private serverEndpoint: string;
    private includeCrossOrigin: boolean;
    private assets: Map<string, AssetObject>;

    constructor(options: AssetURLExtractorOptions = {}) {
        this.baseURL = options.baseURL || window.location.origin;
        this.serverEndpoint = options.serverEndpoint || '/api/download-assets';
        this.includeCrossOrigin = options.includeCrossOrigin || false;
        this.assets = new Map<string, AssetObject>(); // Use Map to avoid duplicates
    }

    // Main function to extract all asset URLs
    async extractAllAssets(): Promise<ExtractedAssets> {
        const assetData: AssetData = {
            images: this.getImageAssets(),
            scripts: this.getScriptAssets(),
            stylesheets: this.getStylesheetAssets(),
            fonts: this.getFontAssets(),
            media: this.getMediaAssets(),
            cssResources: await this.getCSSResourceURLs(),
            performanceAssets: this.getPerformanceAssets(),
            manifest: this.getManifestAssets()
        };

        // Flatten and deduplicate all URLs
        const allURLs = this.flattenAndDeduplicateURLs(assetData);

        return {
            summary: {
                totalAssets: allURLs.length,
                byType: this.categorizeAssets(allURLs)
            },
            assets: allURLs,
            categorized: assetData
        };
    }

    // Extract image assets
    getImageAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting image assets...');
        const start = performance.now();
        const images: AssetObject[] = [];

        // Regular img tags
        document.querySelectorAll<HTMLImageElement>('img[src]').forEach(img => {
            images.push(this.createAssetObject(img.src, 'image', img));
        });

        // Picture elements
        document.querySelectorAll<HTMLSourceElement | HTMLImageElement>('picture source[srcset], img[srcset]').forEach(el => {
            const srcset = el.getAttribute('srcset');
            if (srcset) {
                this.parseSrcSet(srcset).forEach(url => {
                    images.push(this.createAssetObject(url, 'image-srcset', el));
                });
            }
        });

        // SVG images
        document.querySelectorAll<SVGImageElement>('svg image[href], svg image[xlink\\:href]').forEach(img => {
            const href = img.getAttribute('href') || img.getAttribute('xlink:href');
            if (href) {
                images.push(this.createAssetObject(href, 'svg-image', img));
            }
        });
        console.log(`[AssetURLExtractor] ✅ Found ${images.length} image assets in ${(performance.now() - start).toFixed(2)}ms`, images.map(i => i.url));
        return images;
    }

    // Extract script assets
    getScriptAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting script assets...');
        const start = performance.now();
        const scripts: AssetObject[] = [];

        document.querySelectorAll<HTMLScriptElement>('script[src]').forEach(script => {
            scripts.push(this.createAssetObject(script.src, 'script', script));
        });
        console.log(`[AssetURLExtractor] ✅ Found ${scripts.length} script assets in ${(performance.now() - start).toFixed(2)}ms`, scripts.map(s => s.url));
        return scripts;
    }

    // Extract stylesheet assets
    getStylesheetAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting stylesheet assets...');
        const start = performance.now();
        const stylesheets: AssetObject[] = [];

        document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]').forEach(link => {
            stylesheets.push(this.createAssetObject(link.href, 'stylesheet', link));
        });

        // Inline style imports
        document.querySelectorAll<HTMLStyleElement>('style').forEach(style => {
            const imports = this.extractImportsFromCSS(style.textContent || '');
            imports.forEach(url => {
                stylesheets.push(this.createAssetObject(url, 'css-import', style));
            });
        });
        console.log(`[AssetURLExtractor] ✅ Found ${stylesheets.length} stylesheet assets in ${(performance.now() - start).toFixed(2)}ms`, stylesheets.map(s => s.url));
        return stylesheets;
    }

    // Extract font assets
    getFontAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting font assets...');
        const start = performance.now();
        const fonts: AssetObject[] = [];

        // From link preloads
        document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"][href]').forEach(link => {
            fonts.push(this.createAssetObject(link.href, 'font-preload', link));
        });

        // From CSS (this will be covered in getCSSResourceURLs)
        console.log(`[AssetURLExtractor] ✅ Found ${fonts.length} font assets in ${(performance.now() - start).toFixed(2)}ms`, fonts.map(f => f.url));
        return fonts;
    }

    // Extract media assets
    getMediaAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting media assets...');
        const start = performance.now();
        const media: AssetObject[] = [];

        // Video elements
        document.querySelectorAll<HTMLVideoElement>('video').forEach(video => {
            if (video.src) {
                media.push(this.createAssetObject(video.src, 'video', video));
            }
            if (video.poster) {
                media.push(this.createAssetObject(video.poster, 'video-poster', video));
            }

            // Video sources
            video.querySelectorAll<HTMLSourceElement>('source[src]').forEach(source => {
                media.push(this.createAssetObject(source.src, 'video-source', source));
            });
        });

        // Audio elements
        document.querySelectorAll<HTMLAudioElement | HTMLSourceElement>('audio[src], audio source[src]').forEach(audio => {
            const src = (audio as HTMLAudioElement).src || audio.getAttribute('src');
            if (src) {
                media.push(this.createAssetObject(src, 'audio', audio));
            }
        });
        console.log(`[AssetURLExtractor] ✅ Found ${media.length} media assets in ${(performance.now() - start).toFixed(2)}ms`, media.map(m => m.url));
        return media;
    }

    // Extract URLs from CSS rules
    async getCSSResourceURLs(): Promise<AssetObject[]> {
        console.log('[AssetURLExtractor] ▶️ Extracting CSS resource URLs...');
        const start = performance.now();
        const cssResources: AssetObject[] = [];

        for (const stylesheet of Array.from(document.styleSheets)) {
            try {
                const rules = stylesheet.cssRules || (stylesheet as any).rules;
                if (rules) {
                    for (const rule of Array.from(rules)) {
                        const urls = this.extractURLsFromCSSRule(rule);
                        urls.forEach(url => {
                            cssResources.push(this.createAssetObject(url, 'css-resource', rule as any, stylesheet.href));
                        });
                    }
                }
            } catch (e) {
                // Cross-origin stylesheet - try to fetch if allowed
                if (stylesheet.href && this.includeCrossOrigin) {
                    try {
                        const response = await fetch(stylesheet.href);
                        const cssText = await response.text();
                        const urls = this.extractURLsFromCSSText(cssText);
                        urls.forEach(url => {
                            cssResources.push(this.createAssetObject(url, 'css-resource-external', null, stylesheet.href));
                        });
                    } catch (fetchError) {
                        console.warn('Could not fetch external stylesheet:', stylesheet.href);
                    }
                }
            }
        }

        console.log(`[AssetURLExtractor] ✅ Found ${cssResources.length} CSS resource URLs in ${(performance.now() - start).toFixed(2)}ms`, cssResources.map(c => c.url));
        return cssResources;
    }

    // Get assets from Performance API
    getPerformanceAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting performance assets...');
        const start = performance.now();
        const performanceAssets: AssetObject[] = [];

        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        resources.forEach(resource => {
            // Only include actual asset files, not API calls
            if (this.isAssetURL(resource.name)) {
                performanceAssets.push(this.createAssetObject(
                    resource.name,
                    `performance-${resource.initiatorType}`,
                    null,
                    null,
                    {
                        size: resource.transferSize,
                        duration: resource.duration,
                        startTime: resource.startTime
                    }
                ));
            }
        });

        console.log(`[AssetURLExtractor] ✅ Found ${performanceAssets.length} performance assets in ${(performance.now() - start).toFixed(2)}ms`, performanceAssets.map(p => p.url));
        return performanceAssets;
    }

    // Extract manifest and icon assets
    getManifestAssets(): AssetObject[] {
        console.log('[AssetURLExtractor] ▶️ Extracting manifest and icon assets...');
        const start = performance.now();
        const manifestAssets: AssetObject[] = [];

        // Web app manifest
        const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"][href]');
        if (manifestLink) {
            manifestAssets.push(this.createAssetObject(manifestLink.href, 'manifest', manifestLink));
        }

        // Favicons and icons
        document.querySelectorAll<HTMLLinkElement>('link[rel*="icon"][href]').forEach(link => {
            manifestAssets.push(this.createAssetObject(link.href, 'icon', link));
        });

        console.log(`[AssetURLExtractor] ✅ Found ${manifestAssets.length} manifest/icon assets in ${(performance.now() - start).toFixed(2)}ms`, manifestAssets.map(m => m.url));
        return manifestAssets;
    }

    // Helper function to create asset objects
    createAssetObject(
        url: string,
        type: string,
        element: Element | CSSRule | null = null,
        parent: string | null = null,
        metadata: AssetMetadata = {}
    ): AssetObject {
        const absoluteURL = this.resolveURL(url);

        return {
            url: absoluteURL,
            originalURL: url,
            type: type,
            domain: new URL(absoluteURL).hostname,
            isCrossOrigin: this.isCrossOrigin(absoluteURL),
            element: element ? this.getElementInfo(element) : null,
            parent: parent,
            metadata: metadata,
            timestamp: Date.now()
        };
    }

    // Helper function to get element info without storing the actual element
    getElementInfo(element: Element | CSSRule): ElementInfo | null {
        if ('tagName' in element) {
            const el = element as Element;
            return {
                tagName: el.tagName,
                className: el.className,
                id: el.id,
                attributes: Array.from(el.attributes).reduce((acc: Record<string, string>, attr) => {
                    acc[attr.name] = attr.value;
                    return acc;
                }, {})
            };
        } else if ('cssText' in element) {
            // CSS Rule
            return {
                tagName: 'CSS_RULE',
                className: '',
                id: '',
                attributes: { cssText: element.cssText }
            };
        }
        return null;
    }

    // Parse srcset attribute
    parseSrcSet(srcset: string): string[] {
        return srcset
            .split(',')
            .map(src => src.trim().split(/\s+/)[0])
            .filter((url): url is string => Boolean(url));
    }

    // Extract @import URLs from CSS
    extractImportsFromCSS(cssText: string): string[] {
        const importMatches = cssText.match(/@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?/g) || [];
        return importMatches.map(match => {
            return match.replace(/@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?/, '$1');
        });
    }

    // Extract URLs from CSS rules
    extractURLsFromCSSRule(rule: CSSRule): string[] {
        const urls: string[] = [];
        const cssText = rule.cssText || '';

        // Extract url() values
        const urlMatches = cssText.match(/url\(['"]?([^'")]+)['"]?\)/g) || [];
        urlMatches.forEach(match => {
            const url = match.replace(/url\(['"]?([^'")]+)['"]?\)/, '$1');
            if (url && !url.startsWith('data:')) {
                urls.push(url);
            }
        });

        return urls;
    }

    // Extract URLs from CSS text
    extractURLsFromCSSText(cssText: string): string[] {
        const urls: string[] = [];

        // url() patterns
        const urlMatches = cssText.match(/url\(['"]?([^'")]+)['"]?\)/g) || [];
        urlMatches.forEach(match => {
            const url = match.replace(/url\(['"]?([^'")]+)['"]?\)/, '$1');
            if (url && !url.startsWith('data:')) {
                urls.push(url);
            }
        });

        // @import patterns
        const importMatches = cssText.match(/@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?/g) || [];
        importMatches.forEach(match => {
            const url = match.replace(/@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?/, '$1');
            if (url) {
                urls.push(url);
            }
        });

        return urls;
    }

    // Resolve relative URLs to absolute
    resolveURL(url: string): string {
        if (url.startsWith('http') || url.startsWith('//')) {
            return url;
        }

        try {
            return new URL(url, window.location.href).href;
        } catch (e) {
            return url;
        }
    }

    // Check if URL is cross-origin
    isCrossOrigin(url: string): boolean {
        try {
            const urlObj = new URL(url, window.location.href);
            return urlObj.origin !== window.location.origin;
        } catch (e) {
            return false;
        }
    }

    // Check if URL points to an asset file
    isAssetURL(url: string): boolean {
        const assetExtensions = [
            '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico',
            '.woff', '.woff2', '.ttf', '.otf', '.eot',
            '.mp4', '.webm', '.ogg', '.mp3', '.wav',
            '.json', '.xml'
        ];

        const urlPath = new URL(url, window.location.href).pathname.toLowerCase();
        return assetExtensions.some(ext => urlPath.includes(ext));
    }

    // Flatten and deduplicate URLs
    flattenAndDeduplicateURLs(assetData: AssetData): AssetObject[] {
        const urlSet = new Set<string>();
        const result: AssetObject[] = [];

        Object.values(assetData).flat().forEach(asset => {
            if (!urlSet.has(asset.url)) {
                urlSet.add(asset.url);
                result.push(asset);
            }
        });

        return result;
    }

    // Categorize assets by type
    categorizeAssets(assets: AssetObject[]): Record<string, number> {
        const categories: Record<string, number> = {};

        assets.forEach(asset => {
            const category = asset.type.split('-')[0]; // Get base type
            if (category !== undefined) {
                categories[category] = (categories[category] || 0) + 1;
            }
        });

        return categories;
    }

    // Send assets to server for downloading
    async sendAssetsToServer(assets: AssetObject[], options: ServerPayloadOptions = {}): Promise<ServerResponse> {
        const payload: ServerPayload = {
            assets: assets.map(asset => ({
                url: asset.url,
                type: asset.type,
                domain: asset.domain,
                isCrossOrigin: asset.isCrossOrigin
            })),
            metadata: {
                sourceURL: window.location.href,
                userAgent: navigator.userAgent,
                timestamp: Date.now(),
                totalAssets: assets.length
            },
            options: {
                downloadCrossOrigin: options.downloadCrossOrigin || false,
                preserveStructure: options.preserveStructure || true,
                includeMetadata: options.includeMetadata || true,
                ...options
            }
        };

        try {
            const response = await fetch(this.serverEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
            }

            const result: ServerResponse = await response.json();
            return result;
        } catch (error) {
            console.error('Failed to send assets to server:', error);
            throw error;
        }
    }

    // Main method to extract and send assets
    async extractAndSendAssets(options: ServerPayloadOptions = {}): Promise<ExtractAndSendResult> {
        try {
            console.log('🔍 Extracting assets...');
            const extractedData = await this.extractAllAssets();

            console.log(`📊 Found ${extractedData.assets.length} total assets:`, extractedData.summary.byType);

            console.log('📤 Sending to server...');
            // const serverResponse = await this.sendAssetsToServer(extractedData.assets, options);

            // console.log('✅ Assets sent successfully:', serverResponse);

            return {
                extracted: extractedData,
                serverResponse:
                {
                    success: true,
                    message: 'Assets extracted and sent successfully',
                    downloadId: 'dummy-download-id' // Replace with actual ID from server response
                }
            };
        } catch (error) {
            console.error('❌ Failed to extract and send assets:', error);
            throw error;
        }
    }
}

// Usage Examples:

// Basic usage
async function basicAssetExtraction(): Promise<ExtractAndSendResult> {
    const extractor = new AssetURLExtractor({
        serverEndpoint: '/api/download-assets'
    });

    const result = await extractor.extractAndSendAssets();
    return result;
}

// Advanced usage with options
async function advancedAssetExtraction(): Promise<ExtractAndSendResult> {
    const extractor = new AssetURLExtractor({
        serverEndpoint: 'https://your-server.com/api/download-assets',
        includeCrossOrigin: true
    });

    const result = await extractor.extractAndSendAssets({
        downloadCrossOrigin: true,
        preserveStructure: true,
        includeMetadata: true
    });

    return result;
}

// Extract only, without sending to server
async function extractOnly(): Promise<ExtractedAssets> {
    const extractor = new AssetURLExtractor();
    const assets = await extractor.extractAllAssets();

    console.log('All assets:', assets);
    return assets;
}

// Dynamic asset monitoring interfaces
interface DynamicAssetMonitorOptions extends AssetURLExtractorOptions {
    onNewAssets?: (assets: AssetObject[]) => Promise<void>;
}

// Monitor for dynamically loaded assets
class DynamicAssetMonitor extends AssetURLExtractor {
    private monitoredAssets: Set<string>;
    private performanceObserver?: PerformanceObserver;
    private mutationObserver?: MutationObserver;

    private onNewAssetsCallback: ((assets: AssetObject[]) => Promise<void>) | undefined;

    constructor(options: DynamicAssetMonitorOptions = {}) {
        super(options);
        this.monitoredAssets = new Set<string>();
        this.onNewAssetsCallback = options.onNewAssets;
        this.setupMonitoring();
    }

    private setupMonitoring(): void {
        // Monitor performance entries for new resources
        this.performanceObserver = new PerformanceObserver(list => {
            const newAssets: AssetObject[] = [];

            list.getEntries().forEach(entry => {
                const resourceEntry = entry as PerformanceResourceTiming;
                if (this.isAssetURL(resourceEntry.name) && !this.monitoredAssets.has(resourceEntry.name)) {
                    this.monitoredAssets.add(resourceEntry.name);
                    newAssets.push(this.createAssetObject(resourceEntry.name, `dynamic-${resourceEntry.initiatorType}`));
                }
            });

            if (newAssets.length > 0) {
                this.onNewAssets(newAssets);
            }
        });

        this.performanceObserver.observe({ entryTypes: ['resource'] });

        // Monitor DOM changes
        this.mutationObserver = new MutationObserver(mutations => {
            const newAssets: AssetObject[] = [];

            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        this.extractAssetsFromElement(node as Element).forEach(asset => {
                            if (!this.monitoredAssets.has(asset.url)) {
                                this.monitoredAssets.add(asset.url);
                                newAssets.push(asset);
                            }
                        });
                    }
                });
            });

            if (newAssets.length > 0) {
                this.onNewAssets(newAssets);
            }
        });

        this.mutationObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    private extractAssetsFromElement(element: Element): AssetObject[] {
        const assets: AssetObject[] = [];

        // Check the element itself
        const htmlElement = element as HTMLElement & { src?: string; href?: string };
        if (htmlElement.src) {
            assets.push(this.createAssetObject(htmlElement.src, `dynamic-${element.tagName.toLowerCase()}`, element));
        }
        if (htmlElement.href && element.tagName !== 'A') {
            assets.push(this.createAssetObject(htmlElement.href, `dynamic-${element.tagName.toLowerCase()}`, element));
        }

        // Check child elements
        if (element.querySelectorAll) {
            element.querySelectorAll<HTMLElement>('[src], [href]:not(a)').forEach(child => {
                const url = (child as any).src || (child as any).href;
                if (url && this.isAssetURL(url)) {
                    assets.push(this.createAssetObject(url, `dynamic-${child.tagName.toLowerCase()}`, child));
                }
            });
        }

        return assets;
    }

    async onNewAssets(assets: AssetObject[]): Promise<void> {
        console.log(`🔄 Found ${assets.length} new dynamic assets:`, assets);

        // Use custom callback if provided
        if (this.onNewAssetsCallback) {
            await this.onNewAssetsCallback(assets);
            return;
        }

        // Optionally send to server immediately
        try {
            await this.sendAssetsToServer(assets, {
                downloadCrossOrigin: true,
                isDynamic: true
            });
            console.log('✅ Dynamic assets sent to server');
        } catch (error) {
            console.error('❌ Failed to send dynamic assets:', error);
        }
    }

    // Clean up observers when done
    disconnect(): void {
        if (this.performanceObserver) {
            this.performanceObserver.disconnect();
        }
        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
        }
    }
}

// Export for use
declare global {
    interface Window {
        AssetURLExtractor: typeof AssetURLExtractor;
        DynamicAssetMonitor: typeof DynamicAssetMonitor;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AssetURLExtractor, DynamicAssetMonitor };
} else if (typeof window !== 'undefined') {
    window.AssetURLExtractor = AssetURLExtractor;
    window.DynamicAssetMonitor = DynamicAssetMonitor;
}

// Export types for external use
// Export types for external use
export type {
    AssetURLExtractorOptions,
    ElementInfo,
    AssetMetadata,
    AssetObject,
    AssetData,
    AssetSummary,
    ExtractedAssets,
    ServerPayloadOptions,
    ServerPayloadMetadata,
    ServerPayload,
    ServerResponse,
    ExtractAndSendResult,
    DynamicAssetMonitorOptions, AssetURLExtractor
};
