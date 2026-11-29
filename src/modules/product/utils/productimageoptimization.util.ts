import { PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import axios from "axios";
import dotenv from "dotenv";
import { r2Client } from "../../../config/r2.config.js";
import type { IOptimizedImage } from "../interfaces/product.interface.js";
import type { IOptimizedImageResult } from "../services/productimageoptimization.service.js";

dotenv.config();

/**
 * Builds standard R2 object keys for optimized product images.
 */
export function getOptimizedR2Keys(productId: string) {
    return {
        coverKey: `products/optimized/${productId}/cover.webp`,
        detailKey: `products/optimized/${productId}/detail.webp`, // kept for cleanup of any legacy detail files
    };
}

/**
 * Builds the public CDN URL for a given R2 storage key.
 */
export function getOptimizedPublicUrl(key: string): string {
    const domain = process.env.BASE_URL_DOMAIN || "oonloop.com";
    return `https://media.${domain}/${key}`;
}

/**
 * Retrieves an image buffer from either an existing Buffer,
 * an internal R2 bucket object, or an external HTTP/HTTPS URL.
 */
export async function fetchImageBuffer(source: Buffer | string): Promise<Buffer> {
    if (Buffer.isBuffer(source)) {
        if (source.length === 0) {
            throw new Error("Provided image buffer is empty");
        }
        return source;
    }

    if (typeof source !== "string" || !source.trim()) {
        throw new Error("Invalid image source: expected Buffer or URL string");
    }

    const trimmedSource = source.trim();

    // Check if the source URL belongs to our Cloudflare R2 media domain
    const mediaDomain = process.env.BASE_URL_DOMAIN ? `media.${process.env.BASE_URL_DOMAIN}` : "media.";
    const isR2Url = trimmedSource.includes(mediaDomain);

    if (isR2Url && process.env.CLOUDFLARE_PUBLIC_BUCKET) {
        try {
            const urlObj = new URL(trimmedSource);
            // Pathname starts with '/', remove the leading slash to get the R2 key
            const key = decodeURIComponent(urlObj.pathname.replace(/^\/+/, ""));

            const r2Response = await r2Client.send(
                new GetObjectCommand({
                    Bucket: process.env.CLOUDFLARE_PUBLIC_BUCKET,
                    Key: key,
                })
            );

            if (r2Response.Body) {
                const bytes = await r2Response.Body.transformToByteArray();
                return Buffer.from(bytes);
            }
        } catch {
            // If direct R2 retrieval fails, fall through to HTTP fetch
        }
    }

    // Fallback or generic HTTP/HTTPS fetch via axios
    try {
        const response = await axios.get<ArrayBuffer>(trimmedSource, {
            responseType: "arraybuffer",
            timeout: 15000,
            maxContentLength: 50 * 1024 * 1024,
            validateStatus: (status) => status >= 200 && status < 300,
        });

        return Buffer.from(response.data);
    } catch (error: any) {
        throw new Error(`Failed to download image from ${trimmedSource}: ${error.message}`);
    }
}

/**
 * Uploads optimized listing cover image (320x320 WebP) to Cloudflare R2.
 */
export async function uploadOptimizedCoverToR2(
    productId: string,
    optimized: IOptimizedImageResult
): Promise<IOptimizedImage> {
    const bucket = process.env.CLOUDFLARE_PUBLIC_BUCKET;
    if (!bucket) {
        throw new Error("Missing required environment variable: CLOUDFLARE_PUBLIC_BUCKET");
    }

    const { coverKey } = getOptimizedR2Keys(productId);

    await r2Client.send(
        new PutObjectCommand({
            Bucket: bucket,
            Key: coverKey,
            Body: optimized.buffer,
            ContentType: "image/webp",
        })
    );

    return {
        url: getOptimizedPublicUrl(coverKey),
        width: optimized.width,
        height: optimized.height,
        format: optimized.format,
        size: optimized.size,
    };
}

/**
 * Deletes optimized cover (and detail if any) images from Cloudflare R2.
 * Safely ignores non-existent keys. Never deletes original product images.
 */
export async function deleteOptimizedImagesFromR2(productId: string): Promise<void> {
    const bucket = process.env.CLOUDFLARE_PUBLIC_BUCKET;
    if (!bucket) return;

    const { coverKey, detailKey } = getOptimizedR2Keys(productId);

    await Promise.allSettled([
        r2Client.send(
            new DeleteObjectCommand({
                Bucket: bucket,
                Key: coverKey,
            })
        ),
        r2Client.send(
            new DeleteObjectCommand({
                Bucket: bucket,
                Key: detailKey,
            })
        ),
    ]);
}
