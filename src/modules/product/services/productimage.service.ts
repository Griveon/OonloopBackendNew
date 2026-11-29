import type { IProductImage } from "../interfaces/product.interface.js";
import { ProductImageRepository } from "../repositories/productimage.repository.js";
import { ProductModel } from "../models/product.model.js";
import { ProductImageOptimizationService } from "./productimageoptimization.service.js";
import {
    fetchImageBuffer,
    uploadOptimizedCoverToR2,
} from "../utils/productimageoptimization.util.js";

export class ProductImageService {
    private repo: ProductImageRepository;
    private optimizationService: ProductImageOptimizationService;

    constructor() {
        this.repo = new ProductImageRepository();
        this.optimizationService = new ProductImageOptimizationService();
    }

    async upload(productId: string, urls: string[], primaryBuffer?: Buffer) {

        const images: IProductImage[] = urls.map((img: any, i) => ({
            url: img.url,       
            name: img.name || "",
            alt: img.alt || "",
            isPrimary: i === 0,
            position: i,
        }));

        const updated = await this.repo.addImages(productId, images);

        // If product has no coverImage and the first newly uploaded image is primary, optimize it
        if (updated && !updated.coverImage && images[0]?.isPrimary) {
            try {
                const buffer = primaryBuffer || (await fetchImageBuffer(images[0].url));
                const optimizationResult = await this.optimizationService.optimizeCoverImage(buffer);
                const uploadedCover = await uploadOptimizedCoverToR2(productId, optimizationResult);
                await ProductModel.updateOne(
                    { _id: productId },
                    { $set: { coverImage: uploadedCover } }
                );
            } catch (err) {
                console.error("Cover image optimization skipped or failed during image upload:", err);
            }
        }

        return updated;
    }

    async getImages(productId: string) {
        return await this.repo.findByProductId(productId);
    }

    async deleteImage(productId: string, imageId: string) {
        return await this.repo.deleteImage(productId, imageId);
    }
}