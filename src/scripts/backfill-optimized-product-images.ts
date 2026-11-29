import mongoose from "mongoose";
import dotenv from "dotenv";
import { connectDatabase } from "../config/database.js";
import { ProductModel } from "../modules/product/models/product.model.js";
import { ProductImageOptimizationService } from "../modules/product/services/productimageoptimization.service.js";
import {
    fetchImageBuffer,
    uploadOptimizedCoverToR2,
} from "../modules/product/utils/productimageoptimization.util.js";

dotenv.config();

interface ScriptOptions {
    dryRun: boolean;
    limit?: number | undefined;
    concurrency: number;
}

const parseArgs = (): ScriptOptions => {
    const args = process.argv.slice(2);
    const apply = args.includes("--apply");
    const dryRun = !apply || args.includes("--dry-run");

    let limit: number | undefined;
    const limitIndex = args.indexOf("--limit");
    const rawLimit = limitIndex !== -1 ? args[limitIndex + 1] : undefined;
    if (rawLimit) {
        limit = parseInt(rawLimit, 10);
    }

    let concurrency = 3;
    const concIndex = args.indexOf("--concurrency");
    const rawConc = concIndex !== -1 ? args[concIndex + 1] : undefined;
    if (rawConc) {
        concurrency = Math.max(1, parseInt(rawConc, 10));
    }

    return { dryRun, limit, concurrency };
};

export const backfillOptimizedProductImages = async (options: ScriptOptions) => {
    const { dryRun, limit, concurrency } = options;

    console.log("============================================================");
    console.log("OONLOOP CLOUDFLARE R2 PRODUCT COVER IMAGE OPTIMIZATION BACKFILL");
    console.log("============================================================");
    console.log(
        `Mode:        ${
            dryRun
                ? "DRY-RUN (Simulating backfill - no R2 uploads or DB changes)"
                : "LIVE APPLY (Generating WebP covers, uploading to R2, updating MongoDB)"
        }`
    );
    if (limit) console.log(`Limit:       ${limit} products`);
    console.log(`Concurrency: ${concurrency} parallel tasks`);
    console.log("------------------------------------------------------------");

    const query = {
        $or: [{ coverImage: null }, { coverImage: { $exists: false } }],
        "images.0": { $exists: true },
    };

    const totalEligible = await ProductModel.countDocuments(query);
    console.log(`Found ${totalEligible} product(s) missing optimized cover images.`);

    if (totalEligible === 0) {
        console.log("All products already have optimized cover images. Nothing to backfill!");
        return { totalEligible: 0, processed: 0, succeeded: 0, failed: 0, skipped: 0 };
    }

    let productQuery = ProductModel.find(query)
        .select("_id name images coverImage")
        .sort({ createdAt: -1 });

    if (limit && limit > 0) {
        productQuery = productQuery.limit(limit);
    }

    const products = await productQuery.lean();
    console.log(`Retrieved ${products.length} product(s) to inspect.\n`);

    const optimizationService = new ProductImageOptimizationService();

    let succeeded = 0;
    let failed = 0;
    let skipped = 0;

    // Process products with controlled concurrency
    const processProduct = async (product: any, index: number) => {
        const prodId = product._id.toString();
        const images = product.images || [];

        // Identify primary cover image or first gallery image
        const coverCandidate = images.find((img: any) => img.isPrimary) || images[0];

        if (!coverCandidate || !coverCandidate.url) {
            console.log(`[${index + 1}/${products.length}] ⏭️  Skipping Product ${prodId} ("${product.name}"): No image URL.`);
            skipped++;
            return;
        }

        const imageUrl = coverCandidate.url;

        if (dryRun) {
            console.log(
                `[${index + 1}/${products.length}] 🔍 [DRY-RUN] Product ${prodId} ("${product.name}"):` +
                `\n      Source Image: ${imageUrl} (isPrimary: ${Boolean(coverCandidate.isPrimary)})` +
                `\n      Target Key:   products/optimized/${prodId}/cover.webp`
            );
            succeeded++;
            return;
        }

        try {
            console.log(`[${index + 1}/${products.length}] ⚙️  Optimizing Product ${prodId} ("${product.name}")...`);
            
            // 1. Fetch image buffer from R2 / CDN
            const buffer = await fetchImageBuffer(imageUrl);

            // 2. Compress and generate 320x320 listing cover via Sharp
            const result = await optimizationService.optimizeCoverImage(buffer);

            // 3. Upload generated WebP cover to R2
            const uploadedCover = await uploadOptimizedCoverToR2(prodId, result);

            // 4. Update MongoDB product document
            await ProductModel.updateOne(
                { _id: product._id },
                {
                    $set: {
                        coverImage: uploadedCover,
                    },
                }
            );

            console.log(
                `[${index + 1}/${products.length}] ✅ Succeeded Product ${prodId}:` +
                `\n      Cover:  ${uploadedCover.width}x${uploadedCover.height} (${(uploadedCover.size / 1024).toFixed(1)} KB)`
            );
            succeeded++;
        } catch (err: any) {
            console.error(
                `[${index + 1}/${products.length}] ❌ Failed Product ${prodId} ("${product.name}"):` +
                `\n      Error: ${err?.message || err}`
            );
            failed++;
        }
    };

    // Chunk through products with concurrency limit
    for (let i = 0; i < products.length; i += concurrency) {
        const batch = products.slice(i, i + concurrency);
        await Promise.all(batch.map((prod, idx) => processProduct(prod, i + idx)));
    }

    console.log("\n------------------------------------------------------------");
    console.log("BACKFILL SUMMARY:");
    console.log(`  Total Inspected: ${products.length}`);
    console.log(`  Succeeded:       ${succeeded}`);
    console.log(`  Failed:          ${failed}`);
    console.log(`  Skipped:         ${skipped}`);
    console.log("============================================================");

    return { totalEligible, processed: products.length, succeeded, failed, skipped };
};

const run = async () => {
    const options = parseArgs();

    try {
        await connectDatabase();
        const summary = await backfillOptimizedProductImages(options);

        if (options.dryRun && summary.processed > 0) {
            console.log("Dry-run complete. To apply changes to Cloudflare R2 and MongoDB, run:");
            console.log("  npm run migrate:product-cover-images -- --apply");
            console.log("or with a limit:");
            console.log("  npm run migrate:product-cover-images -- --apply --limit 50");
        }
    } catch (error: any) {
        console.error("Backfill script error:", error?.message || error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

// Execute if run directly from CLI
const entryScript = process.argv[1];
if (entryScript && entryScript.includes("backfill-optimized-product-images")) {
    void run();
}
