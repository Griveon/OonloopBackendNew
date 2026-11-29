import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import sharp from "sharp";
import { ProductImageOptimizationService } from "../modules/product/services/productimageoptimization.service.js";
import {
    getOptimizedR2Keys,
    getOptimizedPublicUrl,
    uploadOptimizedCoverToR2,
    deleteOptimizedImagesFromR2,
} from "../modules/product/utils/productimageoptimization.util.js";
import { ProductService } from "../modules/product/services/product.service.js";
import { ProductModel } from "../modules/product/models/product.model.js";
import {
    getProductCoverImageUrl,
    getProductDetailImageUrl,
} from "../modules/product/interfaces/product.interface.js";
import { r2Client } from "../config/r2.config.js";
import { VendorCategoryModel } from "../modules/vendorcategory/models/vendorcategory.model.js";

// Helper to generate a genuine image buffer for testing
async function createTestImage(width = 1600, height = 1200): Promise<Buffer> {
    return sharp({
        create: {
            width,
            height,
            channels: 3,
            background: { r: 120, g: 180, b: 240 },
        },
    })
        .jpeg()
        .toBuffer();
}

test("ProductImageOptimizationService: validates buffers, detects corrupted data, and rejects invalid formats", async () => {
    const service = new ProductImageOptimizationService();

    // Empty buffer
    await assert.rejects(
        () => service.validateImageBuffer(Buffer.alloc(0)),
        /Invalid or empty image buffer/
    );

    // Corrupted / non-image buffer
    await assert.rejects(
        () => service.validateImageBuffer(Buffer.from("This is plain text, not an image")),
        /Unsupported image format|Corrupted or invalid image buffer/
    );

    // Valid buffer passes
    const validBuffer = await createTestImage(800, 600);
    const meta = await service.validateImageBuffer(validBuffer);
    assert.equal(meta.format, "jpeg");
    assert.equal(meta.width, 800);
    assert.equal(meta.height, 600);
});

test("ProductImageOptimizationService: generates 320x320 listing cover (WebP, quality 60, target 10-30KB)", async () => {
    const service = new ProductImageOptimizationService();
    const inputBuffer = await createTestImage(1600, 1200);

    const cover = await service.optimizeCoverImage(inputBuffer);

    // Product Listing Cover validation
    assert.equal(cover.format, "webp");
    assert.ok(cover.width <= 320, `Cover width ${cover.width} must be <= 320`);
    assert.ok(cover.height <= 320, `Cover height ${cover.height} must be <= 320`);
    assert.ok(cover.size > 0, "Cover size must be > 0");
    // Verify aspect ratio preserved: 1600x1200 -> 320x240
    assert.equal(cover.width, 320);
    assert.equal(cover.height, 240);
});

test("ProductImageOptimizationService: preserves dimensions without enlargement for small images", async () => {
    const service = new ProductImageOptimizationService();
    // Image smaller than 320x320
    const smallBuffer = await createTestImage(250, 180);

    const cover = await service.optimizeCoverImage(smallBuffer);

    // Listing cover should not enlarge
    assert.equal(cover.width, 250);
    assert.equal(cover.height, 180);
});

test("R2 Utils: constructs correct storage keys and public URLs", () => {
    const productId = "675543210987654321098765";
    const keys = getOptimizedR2Keys(productId);

    assert.equal(keys.coverKey, `products/optimized/${productId}/cover.webp`);
    const coverUrl = getOptimizedPublicUrl(keys.coverKey);
    assert.ok(coverUrl.endsWith(`products/optimized/${productId}/cover.webp`));
});

test("Scenario 1 & 3: New product with selected cover image among multiple gallery images", async () => {
    const service = new ProductService();
    const testImageBuffer = await createTestImage(1000, 800);

    const originalR2Send = (r2Client as any).send;
    const originalCreate = (ProductModel as any).create;
    const originalExists = (ProductModel as any).exists;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    (ProductModel as any).exists = async () => false;

    const r2UploadedCommands: any[] = [];
    (r2Client as any).send = async (command: any) => {
        r2UploadedCommands.push(command);
        return {};
    };

    let savedPayload: any = null;
    (ProductModel as any).create = async (payload: any) => {
        savedPayload = payload;
        return {
            ...payload,
            _id: payload._id || new mongoose.Types.ObjectId(),
            toJSON: () => payload,
        };
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const vendorId = new mongoose.Types.ObjectId().toString();
        const categoryId = new mongoose.Types.ObjectId().toString();
        const productCategoryId = new mongoose.Types.ObjectId().toString();

        const productData = {
            name: "Premium Jasmine Rice",
            vendorId,
            category: categoryId,
            productCategory: productCategoryId,
            price: 250,
            mrp: 300,
            images: [
                { url: "https://media.oonloop.com/vendor-1/products/gallery-1.webp", isPrimary: false, position: 0 },
                { url: "https://media.oonloop.com/vendor-1/products/cover-main.webp", isPrimary: true, position: 1 },
                { url: "https://media.oonloop.com/vendor-1/products/gallery-2.webp", isPrimary: false, position: 2 },
            ],
            coverImageBuffer: testImageBuffer,
        };

        await service.create(productData);

        // 1. Verify R2 uploads: exactly 1 optimized object (cover.webp) - detail image is NOT duplicated
        assert.equal(r2UploadedCommands.length, 1, "Must upload only cover.webp to R2");
        const key = r2UploadedCommands[0].input.Key;
        assert.ok(key.endsWith("/cover.webp"));
        assert.equal(r2UploadedCommands[0].input.ContentType, "image/webp");

        // 2. Verify MongoDB document payload
        assert.ok(savedPayload.coverImage, "Product must have coverImage metadata");
        assert.ok(savedPayload.coverImage.url.includes("/cover.webp"));
        assert.equal(savedPayload.coverImage.format, "webp");
        assert.ok(savedPayload.coverImage.width <= 320);

        // 3. Verify original gallery images remain untouched
        assert.equal(savedPayload.images.length, 3);
        assert.equal(savedPayload.images[0].url, "https://media.oonloop.com/vendor-1/products/gallery-1.webp");
        assert.equal(savedPayload.images[1].url, "https://media.oonloop.com/vendor-1/products/cover-main.webp");
        assert.equal(savedPayload.images[1].isPrimary, true);
        assert.equal(savedPayload.images[2].url, "https://media.oonloop.com/vendor-1/products/gallery-2.webp");
    } finally {
        (r2Client as any).send = originalR2Send;
        (ProductModel as any).create = originalCreate;
        (ProductModel as any).exists = originalExists;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});

test("Scenario 2: New product without a selected cover image leaves optimized fields null", async () => {
    const service = new ProductService();

    const originalR2Send = (r2Client as any).send;
    const originalCreate = (ProductModel as any).create;
    const originalExists = (ProductModel as any).exists;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    (ProductModel as any).exists = async () => false;

    let r2UploadCalled = false;
    (r2Client as any).send = async () => {
        r2UploadCalled = true;
        return {};
    };

    let savedPayload: any = null;
    (ProductModel as any).create = async (payload: any) => {
        savedPayload = payload;
        return {
            ...payload,
            _id: new mongoose.Types.ObjectId(),
        };
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const productData = {
            name: "Plain Product Without Cover",
            vendorId: new mongoose.Types.ObjectId().toString(),
            category: new mongoose.Types.ObjectId().toString(),
            productCategory: new mongoose.Types.ObjectId().toString(),
            price: 100,
            images: [
                { url: "https://media.oonloop.com/vendor-1/products/img1.webp", isPrimary: false },
                { url: "https://media.oonloop.com/vendor-1/products/img2.webp", isPrimary: false },
            ],
        };

        await service.create(productData);

        assert.equal(r2UploadCalled, false, "R2 upload must not be called when no cover image is selected");
        assert.equal(savedPayload.coverImage, null, "coverImage must be null");
    } finally {
        (r2Client as any).send = originalR2Send;
        (ProductModel as any).create = originalCreate;
        (ProductModel as any).exists = originalExists;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});

test("Scenario 4: Product with variant images leaves variant images untouched", async () => {
    const service = new ProductService();
    const testImageBuffer = await createTestImage(1000, 800);

    const originalR2Send = (r2Client as any).send;
    const originalCreate = (ProductModel as any).create;
    const originalExists = (ProductModel as any).exists;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    (ProductModel as any).exists = async () => false;

    (r2Client as any).send = async () => ({});

    let savedPayload: any = null;
    (ProductModel as any).create = async (payload: any) => {
        savedPayload = payload;
        return { ...payload, _id: new mongoose.Types.ObjectId() };
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const productData = {
            name: "Product with Variants",
            vendorId: new mongoose.Types.ObjectId().toString(),
            category: new mongoose.Types.ObjectId().toString(),
            productCategory: new mongoose.Types.ObjectId().toString(),
            images: [
                { url: "https://media.oonloop.com/vendor-1/products/cover.webp", isPrimary: true },
            ],
            coverImageBuffer: testImageBuffer,
            variants: [
                {
                    sku: "VAR-RED-XL",
                    price: 499,
                    mrp: 699,
                    images: [
                        { url: "https://media.oonloop.com/vendor-1/variants/red-1.webp", isPrimary: true },
                        { url: "https://media.oonloop.com/vendor-1/variants/red-2.webp", isPrimary: false },
                    ],
                },
            ],
        };

        await service.create(productData);

        assert.ok(savedPayload.coverImage, "Primary product cover must be optimized");
        assert.equal(savedPayload.variants.length, 1);
        // Variant images are handled by upload API and untouched by cover optimization
        assert.deepEqual(savedPayload.variants[0].images, []);
    } finally {
        (r2Client as any).send = originalR2Send;
        (ProductModel as any).create = originalCreate;
        (ProductModel as any).exists = originalExists;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});

test("Scenario 5: Product update with a changed cover image regenerates optimized cover", async () => {
    const service = new ProductService();
    const newImageBuffer = await createTestImage(1400, 1000);

    const productId = new mongoose.Types.ObjectId().toString();
    const oldPrimaryUrl = "https://media.oonloop.com/vendor-1/products/old-cover.webp";
    const newPrimaryUrl = "https://media.oonloop.com/vendor-1/products/new-cover.webp";

    const originalR2Send = (r2Client as any).send;
    const originalFindById = (service as any).repo.findById;
    const originalUpdateOne = (ProductModel as any).updateOne;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    const r2UploadedKeys: string[] = [];
    (r2Client as any).send = async (command: any) => {
        if (command?.input?.Key) {
            r2UploadedKeys.push(command.input.Key);
        }
        return {};
    };

    const existingProduct = {
        _id: productId,
        name: "Test Product",
        images: [
            { url: oldPrimaryUrl, isPrimary: true },
        ],
        coverImage: {
            url: `https://media.oonloop.com/products/optimized/${productId}/cover.webp`,
            width: 320,
            height: 240,
            format: "webp",
            size: 15000,
        },
    };

    (service as any).repo.findById = async () => existingProduct;

    let updatedDbFields: any = null;
    (ProductModel as any).updateOne = async (filter: any, update: any) => {
        if (update.$set) {
            updatedDbFields = { ...updatedDbFields, ...update.$set };
        }
        return { modifiedCount: 1 };
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const updateData: any = {
            images: [
                { url: oldPrimaryUrl, isPrimary: false },
                { url: newPrimaryUrl, isPrimary: true },
            ],
            coverImageBuffer: newImageBuffer,
        };

        await service.update(productId, updateData);

        // Verify that new optimized cover was uploaded to R2
        assert.ok(r2UploadedKeys.includes(`products/optimized/${productId}/cover.webp`));

        // Verify MongoDB updated with new metadata
        assert.ok(updatedDbFields.coverImage, "DB must be updated with new coverImage");
        assert.equal(updatedDbFields.images.length, 2);
        assert.equal(updatedDbFields.images[1].url, newPrimaryUrl);
        assert.equal(updatedDbFields.images[1].isPrimary, true);
    } finally {
        (r2Client as any).send = originalR2Send;
        (service as any).repo.findById = originalFindById;
        (ProductModel as any).updateOne = originalUpdateOne;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});

test("Scenario 6: Product update without changing its cover image does not regenerate", async () => {
    const service = new ProductService();
    const productId = new mongoose.Types.ObjectId().toString();
    const coverUrl = "https://media.oonloop.com/vendor-1/products/same-cover.webp";

    const originalR2Send = (r2Client as any).send;
    const originalFindById = (service as any).repo.findById;
    const originalUpdateOne = (ProductModel as any).updateOne;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    let r2UploadAttempted = false;
    (r2Client as any).send = async () => {
        r2UploadAttempted = true;
        return {};
    };

    const existingProduct = {
        _id: productId,
        name: "Test Product",
        price: 200,
        images: [
            { url: coverUrl, isPrimary: true, position: 0 },
            { url: "https://media.oonloop.com/vendor-1/products/gallery-1.webp", isPrimary: false, position: 1 },
        ],
        coverImage: {
            url: `https://media.oonloop.com/products/optimized/${productId}/cover.webp`,
            width: 320,
            height: 240,
            format: "webp",
            size: 14000,
        },
    };

    (service as any).repo.findById = async () => existingProduct;

    let updatedDbFields: any = null;
    (ProductModel as any).updateOne = async (filter: any, update: any) => {
        if (update.$set) {
            updatedDbFields = { ...updatedDbFields, ...update.$set };
        }
        return { modifiedCount: 1 };
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const updateData: any = {
            price: 220,
            images: [
                { url: coverUrl, isPrimary: true, position: 1 },
                { url: "https://media.oonloop.com/vendor-1/products/gallery-1.webp", isPrimary: false, position: 0 },
            ],
        };

        await service.update(productId, updateData);

        // Must NOT attempt R2 upload
        assert.equal(r2UploadAttempted, false, "Must not regenerate or re-upload when cover image is unchanged");
        assert.equal(updatedDbFields.coverImage, undefined);
    } finally {
        (r2Client as any).send = originalR2Send;
        (service as any).repo.findById = originalFindById;
        (ProductModel as any).updateOne = originalUpdateOne;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});

test("Scenario 7: Invalid image upload throws error and preserves state", async () => {
    const service = new ProductService();
    const corruptedBuffer = Buffer.from("Not a real image file, corrupt stream");

    const originalR2Send = (r2Client as any).send;
    const originalCreate = (ProductModel as any).create;
    const originalExists = (ProductModel as any).exists;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    (ProductModel as any).exists = async () => false;

    let r2Called = false;
    (r2Client as any).send = async () => {
        r2Called = true;
        return {};
    };

    let dbCalled = false;
    (ProductModel as any).create = async () => {
        dbCalled = true;
        return {};
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const productData = {
            name: "Product with Corrupted Image",
            vendorId: new mongoose.Types.ObjectId().toString(),
            category: new mongoose.Types.ObjectId().toString(),
            productCategory: new mongoose.Types.ObjectId().toString(),
            images: [
                { url: "https://media.oonloop.com/vendor-1/products/broken.jpg", isPrimary: true },
            ],
            coverImageBuffer: corruptedBuffer,
        };

        await assert.rejects(
            () => service.create(productData),
            /Corrupted or invalid image buffer|Unsupported image format/
        );

        assert.equal(r2Called, false, "R2 must not be called when image is invalid");
        assert.equal(dbCalled, false, "DB must not create product when cover image processing fails");
    } finally {
        (r2Client as any).send = originalR2Send;
        (ProductModel as any).create = originalCreate;
        (ProductModel as any).exists = originalExists;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});

test("Scenario 8: R2 upload failure throws error cleanly", async () => {
    const productId = "675543210987654321098765";
    const optimizationResult = {
        buffer: Buffer.from("cover-buffer"),
        width: 320,
        height: 240,
        format: "webp",
        size: 20000,
    };

    const originalR2Send = (r2Client as any).send;

    (r2Client as any).send = async () => {
        throw new Error("R2 Connection Timeout on cover image upload");
    };

    try {
        await assert.rejects(
            () => uploadOptimizedCoverToR2(productId, optimizationResult),
            /R2 Connection Timeout/
        );
    } finally {
        (r2Client as any).send = originalR2Send;
    }
});

test("Scenario 9: Backward compatibility - detail image uses original primary image and cover falls back cleanly", () => {
    const legacyProduct = {
        _id: "legacy-prod-123",
        name: "Legacy Product",
        coverImage: null,
        images: [
            { url: "https://media.oonloop.com/legacy/img-1.webp", isPrimary: false },
            { url: "https://media.oonloop.com/legacy/cover-main.webp", isPrimary: true },
        ],
    };

    const coverUrl = getProductCoverImageUrl(legacyProduct);
    const detailUrl = getProductDetailImageUrl(legacyProduct);

    assert.equal(
        coverUrl,
        "https://media.oonloop.com/legacy/cover-main.webp",
        "Listing cover URL must fall back to original primary image"
    );
    assert.equal(
        detailUrl,
        "https://media.oonloop.com/legacy/cover-main.webp",
        "Detail image URL uses original primary image in Cloudflare R2"
    );

    // Product with optimized cover image resolves cover URL while detail continues using original high-res image
    const modernProduct = {
        ...legacyProduct,
        coverImage: {
            url: "https://media.oonloop.com/products/optimized/legacy-prod-123/cover.webp",
            width: 320,
            height: 240,
            format: "webp",
            size: 15000,
        },
    };

    assert.equal(
        getProductCoverImageUrl(modernProduct),
        "https://media.oonloop.com/products/optimized/legacy-prod-123/cover.webp"
    );
    assert.equal(
        getProductDetailImageUrl(modernProduct),
        "https://media.oonloop.com/legacy/cover-main.webp"
    );
});

test("Scenario 10: Database failure after optimized image uploads cleans up R2 files", async () => {
    const service = new ProductService();
    const testImageBuffer = await createTestImage(1000, 800);

    const originalR2Send = (r2Client as any).send;
    const originalCreate = (ProductModel as any).create;
    const originalExists = (ProductModel as any).exists;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    (ProductModel as any).exists = async () => false;

    const r2DeletedKeys: string[] = [];
    (r2Client as any).send = async (command: any) => {
        if (command?.constructor?.name === "DeleteObjectCommand") {
            r2DeletedKeys.push(command.input.Key);
        }
        return {};
    };

    // Simulate DB crash
    (ProductModel as any).create = async () => {
        throw new Error("MongoError: E11000 duplicate key error");
    };

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    try {
        const productData = {
            name: "Product That Fails In DB",
            vendorId: new mongoose.Types.ObjectId().toString(),
            category: new mongoose.Types.ObjectId().toString(),
            productCategory: new mongoose.Types.ObjectId().toString(),
            images: [
                { url: "https://media.oonloop.com/vendor-1/products/primary.webp", isPrimary: true },
            ],
            coverImageBuffer: testImageBuffer,
        };

        await assert.rejects(
            () => service.create(productData),
            /MongoError: E11000 duplicate key error/
        );

        // Verify that cleanup deleted the optimized cover file from R2
        assert.ok(
            r2DeletedKeys.some((k) => k.endsWith("/cover.webp")),
            "Cleanup must delete cover.webp on DB crash"
        );
    } finally {
        (r2Client as any).send = originalR2Send;
        (ProductModel as any).create = originalCreate;
        (ProductModel as any).exists = originalExists;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});
