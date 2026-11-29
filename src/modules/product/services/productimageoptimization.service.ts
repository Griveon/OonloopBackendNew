import sharp from "sharp";

export interface IOptimizedImageResult {
    buffer: Buffer;
    width: number;
    height: number;
    format: string;
    size: number;
}

export class ProductImageOptimizationService {
    private static readonly MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB max file size
    private static readonly ALLOWED_FORMATS = new Set([
        "jpeg",
        "jpg",
        "png",
        "webp",
        "avif",
        "tiff",
        "gif",
        "svg",
    ]);

    // Listing cover specs
    private static readonly COVER_MAX_DIMENSION = 320;
    private static readonly COVER_INITIAL_QUALITY = 60;
    private static readonly COVER_EFFORT = 5;
    private static readonly COVER_TARGET_MAX_SIZE = 30 * 1024; // 30 KB target
    private static readonly COVER_FALLBACK_QUALITIES = [50, 40];

    /**
     * Validates an image buffer for non-emptiness, maximum size,
     * supported MIME/format, and structural integrity.
     */
    async validateImageBuffer(buffer: Buffer): Promise<sharp.Metadata> {
        if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
            throw new Error("Invalid or empty image buffer");
        }

        if (buffer.length > ProductImageOptimizationService.MAX_FILE_SIZE) {
            throw new Error(
                `Image exceeds maximum allowed size of ${ProductImageOptimizationService.MAX_FILE_SIZE / (1024 * 1024)}MB`
            );
        }

        try {
            const metadata = await sharp(buffer).metadata();

            if (!metadata.format || !ProductImageOptimizationService.ALLOWED_FORMATS.has(metadata.format.toLowerCase())) {
                throw new Error(`Unsupported image format: ${metadata.format || "unknown"}`);
            }

            if (!metadata.width || !metadata.height || metadata.width <= 0 || metadata.height <= 0) {
                throw new Error("Invalid image dimensions");
            }

            return metadata;
        } catch (error: any) {
            if (error.message?.includes("Unsupported") || error.message?.includes("Invalid")) {
                throw error;
            }
            throw new Error(`Corrupted or invalid image buffer: ${error.message}`);
        }
    }

    /**
     * Optimizes a product cover image for product cards, listings, and catalog grids:
     * - 320x320 max bounding box
     * - WebP format
     * - Initial quality: 60, effort: 5
     * - Target file size: 10-30 KB
     * - Automatic EXIF orientation correction via .rotate()
     * - fit: "inside", withoutEnlargement: true (preserves aspect ratio)
     */
    async optimizeCoverImage(buffer: Buffer): Promise<IOptimizedImageResult> {
        await this.validateImageBuffer(buffer);

        try {
            let coverProcess = await sharp(buffer)
                .rotate()
                .resize({
                    width: ProductImageOptimizationService.COVER_MAX_DIMENSION,
                    height: ProductImageOptimizationService.COVER_MAX_DIMENSION,
                    fit: "inside",
                    withoutEnlargement: true,
                })
                .webp({
                    quality: ProductImageOptimizationService.COVER_INITIAL_QUALITY,
                    effort: ProductImageOptimizationService.COVER_EFFORT,
                })
                .toBuffer({ resolveWithObject: true });

            // If listing cover exceeds 30 KB target, step down quality to 50, then 40
            if (coverProcess.info.size > ProductImageOptimizationService.COVER_TARGET_MAX_SIZE) {
                for (const nextQuality of ProductImageOptimizationService.COVER_FALLBACK_QUALITIES) {
                    const candidate = await sharp(buffer)
                        .rotate()
                        .resize({
                            width: ProductImageOptimizationService.COVER_MAX_DIMENSION,
                            height: ProductImageOptimizationService.COVER_MAX_DIMENSION,
                            fit: "inside",
                            withoutEnlargement: true,
                        })
                        .webp({
                            quality: nextQuality,
                            effort: ProductImageOptimizationService.COVER_EFFORT,
                        })
                        .toBuffer({ resolveWithObject: true });

                    coverProcess = candidate;
                    if (candidate.info.size <= ProductImageOptimizationService.COVER_TARGET_MAX_SIZE) {
                        break;
                    }
                }
            }

            return {
                buffer: coverProcess.data,
                width: coverProcess.info.width,
                height: coverProcess.info.height,
                format: "webp",
                size: coverProcess.info.size,
            };
        } catch (error: any) {
            throw new Error(`Sharp image processing failed: ${error.message}`);
        }
    }
}
