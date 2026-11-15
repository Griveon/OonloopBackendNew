import axios from "axios";
import dns from "node:dns";
import https from "node:https";
import http from "node:http";
import { URL } from "node:url";

export interface ICoordinates {
    latitude: number;
    longitude: number;
}

const publicResolver = new dns.promises.Resolver();
try {
    publicResolver.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);
} catch {
    // Ignore if not supported in environment
}

async function resolveHostWithFallback(hostname: string): Promise<string | null> {
    if (
        /(?:goo\.gl|maps\.app\.goo\.gl|g\.co|bit\.ly|tinyurl\.com|google\.com)$/i.test(
            hostname
        )
    ) {
        try {
            const ips = await publicResolver.resolve4(hostname);
            if (ips && ips.length > 0 && ips[0]) {
                return ips[0];
            }
        } catch {
            // Fall back to standard DNS
        }
    }

    try {
        const standard = await dns.promises.lookup(hostname, { family: 4 });
        if (standard?.address) {
            return standard.address;
        }
    } catch {
        // Ignored
    }

    return null;
}

/**
 * Follows HTTP/HTTPS redirects manually using a custom public DNS resolver
 * to bypass local ISP DNS poisoning or routing blackholes on shortened map domains.
 */
async function followRedirectsAndExtract(
    initialUrl: string,
    maxHops = 5
): Promise<ICoordinates | null> {
    let currentUrl = initialUrl;

    for (let hop = 0; hop < maxHops; hop++) {
        const coords = extractCoordinatesFromUrlString(currentUrl);
        if (coords) {
            return coords;
        }

        try {
            const parsed = new URL(currentUrl);
            const isHttps = parsed.protocol === "https:";
            const client = isHttps ? https : http;
            const hostname = parsed.hostname;

            const ip = await resolveHostWithFallback(hostname);

            const options: https.RequestOptions = {
                protocol: parsed.protocol,
                hostname: hostname,
                path: parsed.pathname + (parsed.search || ""),
                method: "GET",
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                },
                timeout: 5000,
            };

            if (ip) {
                options.lookup = (_hostname, opt: any, cb: any) => {
                    const callback = typeof opt === "function" ? opt : cb;
                    const isAll = typeof opt === "object" && opt && opt.all;
                    if (isAll) {
                        callback(null, [{ address: ip, family: 4 }]);
                    } else {
                        callback(null, ip, 4);
                    }
                };
            }

            const response = await new Promise<{
                statusCode?: number | undefined;
                headers: http.IncomingHttpHeaders;
                body: string;
            }>((resolve, reject) => {
                const req = client.request(options, (res) => {
                    const location = res.headers.location;
                    if (
                        res.statusCode &&
                        res.statusCode >= 300 &&
                        res.statusCode < 400 &&
                        location
                    ) {
                        req.destroy();
                        return resolve({
                            statusCode: res.statusCode,
                            headers: res.headers,
                            body: "",
                        });
                    }

                    let body = "";
                    res.setEncoding("utf8");
                    res.on("data", (chunk) => {
                        body += chunk;
                        if (body.length > 65536) {
                            req.destroy();
                            resolve({
                                statusCode: res.statusCode,
                                headers: res.headers,
                                body,
                            });
                        }
                    });
                    res.on("end", () => {
                        resolve({
                            statusCode: res.statusCode,
                            headers: res.headers,
                            body,
                        });
                    });
                });

                req.on("timeout", () => {
                    req.destroy();
                    reject(new Error("Request timeout"));
                });
                req.on("error", reject);
                req.end();
            });

            if (response.headers.location) {
                const redirectUrl = new URL(
                    response.headers.location,
                    currentUrl
                ).toString();
                const locCoords = extractCoordinatesFromUrlString(redirectUrl);
                if (locCoords) {
                    return locCoords;
                }
                currentUrl = redirectUrl;
                continue;
            }

            if (response.body) {
                const htmlCoords = extractCoordinatesFromHtml(response.body);
                if (htmlCoords) {
                    return htmlCoords;
                }
            }

            break;
        } catch {
            break;
        }
    }

    return null;
}

/**
 * Validates geographical latitude and longitude values.
 */
export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
    if (typeof lat !== "number" || typeof lng !== "number") {
        return false;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
        return false;
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return false;
    }
    if (lat === 0 && lng === 0) {
        return false;
    }
    return true;
}

/**
 * Extracts coordinates from an expanded Google Maps URL string, query string, or fragment.
 */
export function extractCoordinatesFromUrlString(
    urlString: string
): ICoordinates | null {
    if (!urlString || typeof urlString !== "string") {
        return null;
    }

    let decoded = urlString;
    try {
        decoded = decodeURIComponent(urlString);
    } catch {
        // Fall back to undecoded string if invalid percent-encoding
    }

    // 1. Google Maps place data format: !3d<lat>!4d<lng> (exact pin coordinates)
    const data3d4dRegex = /!3d(-?\d+(?:\.\d+)?).*?!4d(-?\d+(?:\.\d+)?)/;
    const match3d4d = decoded.match(data3d4dRegex);
    if (match3d4d && match3d4d[1] && match3d4d[2]) {
        const lat = parseFloat(match3d4d[1]);
        const lng = parseFloat(match3d4d[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    // Also check inverted !4d<lng>!3d<lat>
    const data4d3dRegex = /!4d(-?\d+(?:\.\d+)?).*?!3d(-?\d+(?:\.\d+)?)/;
    const match4d3d = decoded.match(data4d3dRegex);
    if (match4d3d && match4d3d[1] && match4d3d[2]) {
        const lng = parseFloat(match4d3d[1]);
        const lat = parseFloat(match4d3d[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    // 2. Fragment coordinates with @lat,lng (e.g. /@12.971598,77.594562 or /@12.971598,77.594562,15z)
    const atRegex = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/;
    const atMatch = decoded.match(atRegex);
    if (atMatch && atMatch[1] && atMatch[2]) {
        const lat = parseFloat(atMatch[1]);
        const lng = parseFloat(atMatch[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    // 3. Dropoff destination parameter (daddr or destination)
    const destRegex =
        /[?&](?:destination|daddr)=(-?\d+(?:\.\d+)?)(?:,|%2C|\+)(-?\d+(?:\.\d+)?)/i;
    const destMatch = decoded.match(destRegex);
    if (destMatch && destMatch[1] && destMatch[2]) {
        const lat = parseFloat(destMatch[1]);
        const lng = parseFloat(destMatch[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    // 4. Standard query parameters (q, query, ll, center, loc, sll)
    const queryRegex =
        /[?&](?:q|query|ll|center|loc|sll)=(-?\d+(?:\.\d+)?)(?:,|%2C|\+)(-?\d+(?:\.\d+)?)/i;
    const queryMatch = decoded.match(queryRegex);
    if (queryMatch && queryMatch[1] && queryMatch[2]) {
        const lat = parseFloat(queryMatch[1]);
        const lng = parseFloat(queryMatch[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    // 5. Path coordinates e.g. /maps/place/12.971598,77.594562 or /maps/search/12.971598+77.594562
    const pathRegex =
        /\/(?:place|search|dir)\/(-?\d+(?:\.\d+)?)(?:,|%2C|\+)(-?\d+(?:\.\d+)?)/i;
    const pathMatch = decoded.match(pathRegex);
    if (pathMatch && pathMatch[1] && pathMatch[2]) {
        const lat = parseFloat(pathMatch[1]);
        const lng = parseFloat(pathMatch[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    // 6. Generic coordinates pattern: lat, lng (at least 3 decimal places)
    const genericRegex =
        /(?:^|[^\d.-])(-?\d{1,2}\.\d{3,})(?:,|%2C|\s+|\+)(-?\d{1,3}\.\d{3,})(?:[^\d.-]|$)/;
    const genericMatch = decoded.match(genericRegex);
    if (genericMatch && genericMatch[1] && genericMatch[2]) {
        const lat = parseFloat(genericMatch[1]);
        const lng = parseFloat(genericMatch[2]);
        if (isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }
    }

    return null;
}

/**
 * Extracts coordinates from an HTML response body if present in metadata, canonical, or script tags.
 */
export function extractCoordinatesFromHtml(html: string): ICoordinates | null {
    if (!html || typeof html !== "string") {
        return null;
    }

    // 1. Meta og:url or canonical URL
    const metaUrlRegex =
        /<meta\s+[^>]*(?:property=["']og:url["']|itemprop=["']image["']|name=["']twitter:image["'])[^>]*content=["']([^"']+)["']/gi;
    let match: RegExpExecArray | null;
    while ((match = metaUrlRegex.exec(html)) !== null) {
        if (match[1]) {
            const coords = extractCoordinatesFromUrlString(match[1]);
            if (coords) return coords;
        }
    }

    // 2. Canonical link
    const canonicalRegex = /<link\s+[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i;
    const canonicalMatch = html.match(canonicalRegex);
    if (canonicalMatch && canonicalMatch[1]) {
        const coords = extractCoordinatesFromUrlString(canonicalMatch[1]);
        if (coords) return coords;
    }

    // 3. Coordinate snippets in inline scripts or window.__initState
    return extractCoordinatesFromUrlString(html);
}

const mapLinkCache = new Map<string, { coords: ICoordinates; expiresAt: number }>();
const directionsCache = new Map<
    string,
    { directions: IDirectionsResult; expiresAt: number }
>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface IDirectionsResult {
    origin?: ICoordinates | undefined;
    destination?: ICoordinates | undefined;
}

/**
 * Geocodes an address or place name using Google Geocoding API if key is present.
 */
export async function geocodePlaceOrAddress(
    text: string
): Promise<ICoordinates | null> {
    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (!key || !text || !text.trim()) return null;
    try {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
            text.trim()
        )}&key=${key}`;
        const response = await axios.get(url, { timeout: 3500 });
        const loc = response.data?.results?.[0]?.geometry?.location;
        if (
            loc &&
            typeof loc.lat === "number" &&
            typeof loc.lng === "number" &&
            isValidCoordinate(loc.lat, loc.lng)
        ) {
            return { latitude: loc.lat, longitude: loc.lng };
        }
    } catch {
        // Silently fall through
    }
    return null;
}

/**
 * Extracts both origin and destination from a directions link if present.
 */
export function extractDirectionsFromUrlString(
    urlString: string
): IDirectionsResult | null {
    if (!urlString || typeof urlString !== "string") return null;
    let decoded = urlString;
    try {
        decoded = decodeURIComponent(urlString);
    } catch {
        // Fall back to undecoded string
    }

    // 1. /maps/dir/origin/destination
    const dirMatch = decoded.match(/\/maps\/dir\/([^/?#]+)\/([^/?#]+)/i);
    if (dirMatch && dirMatch[1] && dirMatch[2]) {
        const originCoords = extractCoordinatesFromUrlString(dirMatch[1]);
        const destCoords = extractCoordinatesFromUrlString(dirMatch[2]);
        if (originCoords || destCoords) {
            return {
                origin: originCoords || undefined,
                destination: destCoords || undefined,
            };
        }
    }

    // 2. Query parameters origin & destination or saddr & daddr
    const origMatch = decoded.match(/[?&](?:origin|saddr)=([^&]+)/i);
    const destMatch = decoded.match(/[?&](?:destination|daddr)=([^&]+)/i);
    if (origMatch || destMatch) {
        const originCoords = (origMatch && origMatch[1])
            ? extractCoordinatesFromUrlString(origMatch[1])
            : null;
        const destCoords = (destMatch && destMatch[1])
            ? extractCoordinatesFromUrlString(destMatch[1])
            : null;
        if (originCoords || destCoords) {
            return {
                origin: originCoords || undefined,
                destination: destCoords || undefined,
            };
        }
    }

    return null;
}

/**
 * Parses any Google Maps URL (standard links, query coordinates, or short links)
 * to numerical latitude and longitude.
 *
 * @param mapLink The Google Maps URL or short link
 * @returns {Promise<ICoordinates | null>} Numerical latitude and longitude, or null if unparseable
 */
export async function parseMapLinkToCoordinates(
    mapLink: string
): Promise<ICoordinates | null> {
    if (!mapLink || typeof mapLink !== "string") {
        return null;
    }

    const trimmed = mapLink.trim();
    if (!trimmed) {
        return null;
    }

    // Check in-memory cache for instant < 1ms resolution
    const cached = mapLinkCache.get(trimmed);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.coords;
    }

    // Ensure URL has a valid protocol
    let normalizedUrl = trimmed;
    if (!/^https?:\/\//i.test(normalizedUrl)) {
        normalizedUrl = `https://${normalizedUrl}`;
    }

    const cachedNorm = mapLinkCache.get(normalizedUrl);
    if (cachedNorm && cachedNorm.expiresAt > Date.now()) {
        return cachedNorm.coords;
    }

    const saveToCache = (coords: ICoordinates | null): ICoordinates | null => {
        if (coords) {
            mapLinkCache.set(trimmed, {
                coords,
                expiresAt: Date.now() + CACHE_TTL_MS,
            });
            mapLinkCache.set(normalizedUrl, {
                coords,
                expiresAt: Date.now() + CACHE_TTL_MS,
            });
        }
        return coords;
    };

    // 1. Check if the URL string itself already contains extractable coordinates
    const directCoords = extractCoordinatesFromUrlString(normalizedUrl);
    if (directCoords) {
        return saveToCache(directCoords);
    }

    // 2. For shortened URLs (e.g. maps.app.goo.gl, goo.gl), follow redirects using custom public DNS
    try {
        const redirectedCoords = await followRedirectsAndExtract(normalizedUrl);
        if (redirectedCoords) {
            return saveToCache(redirectedCoords);
        }
    } catch {
        // Fall back to standard axios
    }

    // 3. Fallback to axios request following redirects
    try {
        const response = await axios.get(normalizedUrl, {
            maxRedirects: 10,
            timeout: 5000,
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            },
            validateStatus: () => true,
        });

        const finalUrl: string | undefined =
            response.request?.res?.responseUrl ||
            response.headers?.location ||
            response.config?.url;

        if (finalUrl) {
            const finalCoords = extractCoordinatesFromUrlString(finalUrl);
            if (finalCoords) {
                return saveToCache(finalCoords);
            }
        }

        if (response.headers?.location) {
            const locationCoords = extractCoordinatesFromUrlString(
                response.headers.location
            );
            if (locationCoords) {
                return saveToCache(locationCoords);
            }
        }

        if (typeof response.data === "string") {
            const htmlCoords = extractCoordinatesFromHtml(response.data);
            if (htmlCoords) {
                return saveToCache(htmlCoords);
            }
        }
    } catch {
        // Silently handle network errors
    }

    // 4. Geocoding fallback: If URL has a place name in the path, resolve via Google Geocoding
    const placeMatch = normalizedUrl.match(/\/maps\/place\/([^/?#@]+)/i);
    if (placeMatch && placeMatch[1]) {
        const cleanName = placeMatch[1].replace(/\+/g, " ");
        const geocoded = await geocodePlaceOrAddress(cleanName);
        if (geocoded) {
            return saveToCache(geocoded);
        }
    }

    return null;
}

export class ManualDeliveryMapLinkService {
    async parseMapLinkToCoordinates(
        mapLink: string
    ): Promise<ICoordinates | null> {
        return parseMapLinkToCoordinates(mapLink);
    }

    async parseDirectionsFromLink(
        mapLink: string
    ): Promise<IDirectionsResult | null> {
        if (!mapLink || typeof mapLink !== "string") return null;
        const trimmed = mapLink.trim();
        if (!trimmed) return null;

        const cached = directionsCache.get(trimmed);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.directions;
        }

        // Try direct directions extraction
        let dirs = extractDirectionsFromUrlString(trimmed);
        if (!dirs) {
            try {
                const response = await axios.get(trimmed, {
                    maxRedirects: 10,
                    timeout: 4000,
                    headers: {
                        "User-Agent":
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        Accept: "text/html,application/xhtml+xml,*/*",
                    },
                    validateStatus: () => true,
                });
                const finalUrl: string | undefined =
                    response.request?.res?.responseUrl ||
                    response.headers?.location ||
                    response.config?.url;
                if (finalUrl) {
                    dirs = extractDirectionsFromUrlString(finalUrl);
                }
            } catch {
                // Ignore
            }
        }

        if (dirs) {
            directionsCache.set(trimmed, {
                directions: dirs,
                expiresAt: Date.now() + CACHE_TTL_MS,
            });
        }
        return dirs;
    }
}
