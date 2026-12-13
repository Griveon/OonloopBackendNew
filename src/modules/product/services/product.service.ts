import { ProductRepository } from "../repositories/product.repository.js";
import type { IProduct } from "../interfaces/product.interface.js";
import { ProductModel } from "../models/product.model.js";
import { VendorCategoryModel } from "../../vendorcategory/models/vendorcategory.model.js";
import slugify from "slugify";
import { CartModel } from "../../cart/models/cart.model.js";
import {
    calculateProductHandling,
    getDefaultAdditionalHandlingSnapshot,
    resolveCategoryHandlingConfig,
    type IAdditionalHandlingConfig,
} from "../utils/pricing.util.js";
import { isProductAvailableNow } from "../../vendor/utils/timetominutes.util.js";
import { normalizeSearchKeywords, escapeRegex } from "../utils/productsearch.util.js";
import mongoose from "mongoose";
import { appCache } from "../../../utils/cache.util.js";
import { ProductImageOptimizationService } from "./productimageoptimization.service.js";
import {
    fetchImageBuffer,
    uploadOptimizedCoverToR2,
    deleteOptimizedImagesFromR2,
} from "../utils/productimageoptimization.util.js";
import type { IOptimizedImage } from "../interfaces/product.interface.js";

export class ProductService {
    private repo: ProductRepository;
    private imageOptimizationService: ProductImageOptimizationService;

    constructor() {
        this.repo = new ProductRepository();
        this.imageOptimizationService = new ProductImageOptimizationService();
    }

    async calculateHandling(
        sellingPrice: number | string,
        mrp: number | string,
        categoryId?: any
    ) {
        const additionalHandling = await this.getCategoryAdditionalHandling(categoryId);
        return calculateProductHandling(sellingPrice, mrp, additionalHandling);
    }

    private async getCategoryAdditionalHandling(
        categoryId: any
    ): Promise<IAdditionalHandlingConfig | null> {
        if (!categoryId) {
            return null;
        }

        const cacheKey = `cat_handling_${String(categoryId)}`;
        const cached = appCache.get<IAdditionalHandlingConfig | null>(cacheKey);
        if (cached !== undefined) {
            return cached;
        }

        let category: any = null;
        if (mongoose.isValidObjectId(categoryId)) {
            category = await VendorCategoryModel.findById(categoryId)
                .select("name additionalHandling")
                .lean();
        } else if (typeof categoryId === "string" && categoryId.trim()) {
            category = await VendorCategoryModel.findOne({
                name: new RegExp(`^${categoryId.trim()}$`, "i"),
            })
                .select("name additionalHandling")
                .lean();
        }

        const resolved = resolveCategoryHandlingConfig(category);
        appCache.set(cacheKey, resolved, 300); // 5 minutes TTL
        return resolved;
    }


    private async generateUniqueSlug(name: string): Promise<string> {
        const baseSlug = slugify(name, {
            lower: true,
            strict: true,
            trim: true,
        });

        let slug = baseSlug;
        let counter = 1;

        while (await ProductModel.exists({ slug })) {
            slug = `${baseSlug}-${counter}`;
            counter++;
        }

        return slug;
    }

    async create(data: any) {
        const { viewCount: _vc, soldCount: _sc, ...safeCreateData } = data || {};
        data = safeCreateData;
        const slug = await this.generateUniqueSlug(data.name);

        // =========================================================
        // 1️⃣ CLEAN IMAGES (ONLY CDN URLs)
        // =========================================================
        const safeImages = Array.isArray(data.images)
            ? data.images
                .filter((img: any) => {
                    const url = img.url || img.uri || "";
                    return url.startsWith("http");
                })
                .map((img: any) => ({
                    url: img.url || img.uri,
                    name: img.name || "",
                    alt: img.alt || "",
                    isPrimary: img.isPrimary || false,
                    position: img.position || 0,
                }))
            : [];

        const additionalHandling = await this.getCategoryAdditionalHandling(data.category);

        // =========================================================
        // 2️⃣ CLEAN VIDEOS (ONLY CDN URLs)
        // =========================================================
        const safeVideos = Array.isArray(data.videos)
            ? data.videos
                .filter((v: any) => {
                    const url = v.url || v.uri || "";
                    return url.startsWith("http");
                })
                .map((v: any) => ({
                    url: v.url || v.uri,
                    name: v.name || "",
                    type: v.type || "",
                    isPrimary: v.isPrimary || false,
                    position: v.position || 0,
                }))
            : [];

        // =========================================================
        // 3️⃣ CLEAN VARIANTS
        // =========================================================
        const safeVariants = Array.isArray(data.variants)
            ? data.variants.map((v: any) => {
                const price = Number(v.price || 0);
                const mrp = Number(v.mrp || 0);
                let handlingCharges = Number(v.productHandlingCharges || 0);
                let productHandling = Number(v.productHandling || handlingCharges);
                let customerSellingPrice = Number(v.customerSellingPrice || price);
                let variantAdditionalHandling = getDefaultAdditionalHandlingSnapshot();

                if (price > 0 && mrp > 0 && price > mrp) {
                    throw new Error("Selling price cannot exceed MRP");
                }

                if (price > 0 && mrp >= price) {
                    const calculated = calculateProductHandling(price, mrp, additionalHandling);
                    handlingCharges = calculated.productHandlingCharges;
                    productHandling = calculated.productHandling;
                    customerSellingPrice = calculated.customerSellingPrice;
                    variantAdditionalHandling = calculated.additionalHandling;
                } else if (price > 0 && !mrp) {
                    customerSellingPrice = price;
                }

                return {
                    // A created product is an independent aggregate. Never trust or
                    // reuse a client/catalog subdocument id; retain it only as an
                    // explicit lineage reference.
                    _id: new mongoose.Types.ObjectId(),
                    ...((v.sourceVariantId || v._id) && mongoose.isValidObjectId(v.sourceVariantId || v._id)
                        ? { sourceVariantId: v.sourceVariantId || v._id }
                        : {}),

                    variantId: v.variantId,
                    attributes: v.attributes || {},

                    unit: v.unit,
                    unitValue: Number(v.unitValue || 0),
                    stock: Number(v.stock || 0),
                    sku: v.sku,
                    price,
                    customerSellingPrice,
                    mrp,
                    productSpecification: v.productSpecification,
                    productHandlingCharges: handlingCharges,
                    productHandling,
                    additionalHandling: variantAdditionalHandling,
                    // Images handled by upload API
                    images: [],
                };
            })
            : [];

        // =========================================================
        // 4️⃣ NORMALIZE AVAILABILITY
        // =========================================================
        const availability = this.normalizeAvailability(data);

        console.log("✅ Normalized Availability:", availability);

        // =========================================================
        // 5️⃣ BUILD FINAL PRODUCT & OPTIMIZE COVER IMAGE
        // =========================================================
        let rootCustomerSellingPrice = data.customerSellingPrice;
        let rootProductHandlingCharges = data.productHandlingCharges;
        let rootProductHandling = data.productHandling;
        let rootAdditionalHandling = getDefaultAdditionalHandlingSnapshot();
        if (data.price !== undefined && data.price !== null) {
            const rootPrice = Number(data.price || 0);
            const rootMrp = Number(data.mrp || 0);
            if (rootPrice > 0 && rootMrp > 0 && rootPrice > rootMrp) {
                throw new Error("Selling price cannot exceed MRP");
            }

            if (rootPrice > 0 && rootMrp >= rootPrice) {
                const calc = calculateProductHandling(rootPrice, rootMrp, additionalHandling);
                rootCustomerSellingPrice = calc.customerSellingPrice;
                rootProductHandlingCharges = calc.productHandlingCharges;
                rootProductHandling = calc.productHandling;
                rootAdditionalHandling = calc.additionalHandling;
            } else {
                rootCustomerSellingPrice = rootPrice;
            }
        }

        const productId = data._id && mongoose.isValidObjectId(data._id)
            ? new mongoose.Types.ObjectId(data._id)
            : new mongoose.Types.ObjectId();

        // Identify explicitly selected cover image (isPrimary === true)
        const primaryCoverImage = safeImages.find((img: any) => img.isPrimary === true);
        let coverImage: IOptimizedImage | null = null;
        let optimizedUploaded = false;

        if (primaryCoverImage) {
            const imageSource = data.coverImageBuffer || primaryCoverImage.url;
            const imageBuffer = await fetchImageBuffer(imageSource);
            const optimizationResult = await this.imageOptimizationService.optimizeCoverImage(imageBuffer);
            coverImage = await uploadOptimizedCoverToR2(productId.toString(), optimizationResult);
            optimizedUploaded = true;
        }

        const productPayload = {
            ...data,
            _id: productId,

            slug,

            availability,

            isMainCatalogProduct: data.isMainCatalogProduct ?? true,

            images: safeImages,
            videos: safeVideos,
            variants: safeVariants,
            coverImage: coverImage ?? null,
            searchKeywords: normalizeSearchKeywords(data.searchKeywords),
            ...(rootCustomerSellingPrice !== undefined ? { customerSellingPrice: rootCustomerSellingPrice } : {}),
            ...(rootProductHandlingCharges !== undefined ? { productHandlingCharges: rootProductHandlingCharges } : {}),
            ...(rootProductHandling !== undefined ? { productHandling: rootProductHandling } : {}),
            additionalHandling: rootAdditionalHandling,
        };

        console.log("📦 Final Product Payload Availability:", productPayload.availability);

        try {
            return await this.repo.create(productPayload);
        } catch (dbError) {
            if (optimizedUploaded) {
                await deleteOptimizedImagesFromR2(productId.toString()).catch((cleanupErr) => {
                    console.error("Failed to cleanup R2 optimized images after DB failure:", cleanupErr);
                });
            }
            throw dbError;
        }
    }


    async getById(id: string, userId?: string) {
        const product = await this.repo.findById(id);

        if (!product) {
            throw new Error("Product not found");
        }

        let cartInfo = {
            isAdded: false,
            quantity: 0,
            cartItemId: null,
        };

        if (userId) {
            const cart = await CartModel.findOne({
                user: userId,
                "items.product": id,
            })
                .select("items")
                .lean();

            if (cart) {
                const item: any = cart.items.find(
                    (i: any) => i.product.toString() === id
                );

                if (item) {
                    cartInfo = {
                        isAdded: true,
                        quantity: item.quantity,
                        cartItemId: item._id,
                    };
                }
            }
        }

        const productObj = (product as any).toObject ? (product as any).toObject() : product;
        if (productObj.customerSellingPrice === undefined && productObj.price !== undefined) {
            productObj.customerSellingPrice = productObj.price;
        }
        if (Array.isArray(productObj.variants)) {
            productObj.variants = productObj.variants.map((v: any) => ({
                ...v,
                customerSellingPrice: v.customerSellingPrice ?? v.price,
            }));
        }

        return {
            ...productObj,
            cart: cartInfo,
        };
    }

    async getAll(page = 1, limit = 10, filter: any = {}) {
        return await this.repo.findAll(filter, page, limit);
    }

    async getAllByVendor(page = 1, limit = 10, filter: any = {}) {
        return this.repo.findByVendor(filter, page, limit);
    }

    async searchMainCatalog(
        keyword: string,
        page = 1,
        limit = 10
    ) {
        return this.repo.searchMainCatalog(keyword, page, limit);
    }

    async update(id: string, data: Partial<IProduct>) {
        const existing = await this.repo.findById(id);
        if (!existing) throw new Error("Product not found");

        const updatePayload: any = { ...data };

        console.log(updatePayload)

        if (data.availability) {
            updatePayload.availability = this.normalizeAvailability(data);
        }

        if (data.searchKeywords !== undefined) {
            updatePayload.searchKeywords = normalizeSearchKeywords(data.searchKeywords);
        }

        // Remove array fields — handled separately below
        delete updatePayload.images;
        delete updatePayload.videos;
        delete updatePayload.variants;
        delete updatePayload.viewCount;
        delete updatePayload.soldCount;

        const pricingCategoryId = updatePayload.category ?? existing.category;
        const additionalHandling = await this.getCategoryAdditionalHandling(pricingCategoryId);

        if (
            updatePayload.price !== undefined ||
            updatePayload.mrp !== undefined ||
            updatePayload.category !== undefined
        ) {
            const rootPrice = Number(updatePayload.price ?? existing.price ?? 0);
            const rootMrp = Number(updatePayload.mrp ?? existing.mrp ?? 0);
            if (rootPrice > 0 && rootMrp > 0 && rootPrice > rootMrp) {
                throw new Error("Selling price cannot exceed MRP");
            }

            if (rootPrice > 0 && rootMrp >= rootPrice) {
                const calc = calculateProductHandling(rootPrice, rootMrp, additionalHandling);
                updatePayload.customerSellingPrice = calc.customerSellingPrice;
                updatePayload.productHandlingCharges = calc.productHandlingCharges;
                updatePayload.productHandling = calc.productHandling;
                updatePayload.additionalHandling = calc.additionalHandling;
            } else {
                updatePayload.customerSellingPrice = rootPrice;
                updatePayload.additionalHandling = getDefaultAdditionalHandlingSnapshot();
            }
        }

        // 1️⃣ UPDATE SCALAR FIELDS ONLY
        if (Object.keys(updatePayload).length > 0) {
            await ProductModel.updateOne({ _id: id }, { $set: updatePayload });
        }

        // 2️⃣ IMAGES → only persist already-uploaded (real URL) images
        //    New images arrive via /upload/product-image which $pushes them separately.
        //    We only manage ordering/alt/isPrimary of existing ones here.
        if (Array.isArray(data.images)) {
            const safeImages = data.images
                .filter((img: any) => {
                    const url = img.url || img.uri || "";
                    return url.startsWith("http"); // skip file:// or empty
                })
                .map((img: any) => ({
                    url: img.url || img.uri,
                    name: img.name || "",
                    alt: img.alt || "",
                    isPrimary: img.isPrimary || false,
                    position: img.position || 0,
                }));

            const existingPrimary = (existing.images || []).find((img: any) => img.isPrimary === true);
            const newPrimary = safeImages.find((img: any) => img.isPrimary === true);

            const imageUpdateFields: any = { images: safeImages };

            if (newPrimary) {
                const coverChanged = !existingPrimary || newPrimary.url !== existingPrimary.url;
                const needsOptimization = coverChanged || !existing.coverImage;

                if (needsOptimization) {
                    const imageSource = (data as any).coverImageBuffer || newPrimary.url;
                    const imageBuffer = await fetchImageBuffer(imageSource);
                    const optimizationResult = await this.imageOptimizationService.optimizeCoverImage(imageBuffer);
                    const uploadedCover = await uploadOptimizedCoverToR2(id, optimizationResult);
                    imageUpdateFields.coverImage = uploadedCover;
                }
            } else if (existingPrimary || existing.coverImage) {
                imageUpdateFields.coverImage = null;
                await deleteOptimizedImagesFromR2(id).catch((err) => {
                    console.error("Failed to delete R2 optimized images on cover removal:", err);
                });
            }

            await ProductModel.updateOne(
                { _id: id },
                { $set: imageUpdateFields }
            );
        }

        // 3️⃣ VIDEOS → same pattern as images
        if (Array.isArray(data.videos)) {
            const safeVideos = data.videos
                .filter((v: any) => {
                    const url = v.url || v.uri || "";
                    return url.startsWith("http");
                })
                .map((v: any) => ({
                    url: v.url || v.uri,
                    name: v.name || "",
                    type: v.type || "",
                    isPrimary: v.isPrimary || false,
                    position: v.position || 0,
                }));

            await ProductModel.updateOne(
                { _id: id },
                { $set: { videos: safeVideos } }
            );
        }

        // 4️⃣ VARIANTS → replace scalar fields + preserve/filter existing images only.
        //    New variant images arrive via /upload/variant-image which $pushes them.
        const variantsToPrice = Array.isArray(data.variants)
            ? data.variants
            : updatePayload.category !== undefined
                ? existing.variants
                : null;

        if (Array.isArray(variantsToPrice)) {
            const existingVariantIds = new Set(
                (existing.variants || []).map((variant: any) => variant._id.toString())
            );
            const usedExistingVariantIds = new Set<string>();

            const safeVariants = variantsToPrice.map((v: any) => {
                const price = Number(v.price || 0);
                const mrp = Number(v.mrp || 0);
                let handlingCharges = Number(v.productHandlingCharges || 0);
                let productHandling = Number(v.productHandling || handlingCharges);
                let customerSellingPrice = Number(v.customerSellingPrice || price);
                let variantAdditionalHandling = getDefaultAdditionalHandlingSnapshot();

                if (price > 0 && mrp > 0 && price > mrp) {
                    throw new Error("Selling price cannot exceed MRP");
                }

                if (price > 0 && mrp >= price) {
                    const calculated = calculateProductHandling(price, mrp, additionalHandling);
                    handlingCharges = calculated.productHandlingCharges;
                    productHandling = calculated.productHandling;
                    customerSellingPrice = calculated.customerSellingPrice;
                    variantAdditionalHandling = calculated.additionalHandling;
                } else if (price > 0 && !mrp) {
                    customerSellingPrice = price;
                }

                const requestedId = v._id?.toString();
                const preservesExistingId = Boolean(
                    requestedId && existingVariantIds.has(requestedId)
                );

                if (preservesExistingId && usedExistingVariantIds.has(requestedId)) {
                    throw new Error("Duplicate variant ID in product update");
                }
                if (preservesExistingId) {
                    usedExistingVariantIds.add(requestedId);
                }

                const variantId = preservesExistingId
                    ? v._id
                    : new mongoose.Types.ObjectId();
                const sourceVariantId = v.sourceVariantId ||
                    (!preservesExistingId && requestedId && mongoose.isValidObjectId(requestedId)
                        ? requestedId
                        : undefined);

                return {
                    // Existing variants keep their id. New/foreign variants receive
                    // a server-generated id, including catalog clones.
                    _id: variantId,
                    ...(sourceVariantId ? { sourceVariantId } : {}),

                    variantId: v.variantId,
                    attributes: v.attributes || {},

                    // Only keep images that are already on CDN (real URLs)
                    // New ones will be $pushed by the upload endpoint after this returns
                    images: (v.images || [])
                        .filter((img: any) => {
                            const url = img.url || img.uri || "";
                            return url.startsWith("http");
                        })
                        .map((img: any) => ({
                            url: img.url || img.uri,
                            name: img.name || "",
                            alt: img.alt || "",
                            isPrimary: img.isPrimary || false,
                            position: img.position || 0,
                        })),

                    unit: v.unit,
                    unitValue: Number(v.unitValue || 0),
                    stock: Number(v.stock || 0),
                    productSpecification: v.productSpecification,
                    productHandlingCharges: handlingCharges,
                    productHandling,
                    additionalHandling: variantAdditionalHandling,
                    sku: v.sku,
                    price,
                    customerSellingPrice,
                    mrp,
                };
            });

            await ProductModel.updateOne(
                { _id: id },
                { $set: { variants: safeVariants } }
            );
        }

        return await this.repo.findById(id);
    }

    async delete(id: string) {
        const existing = await this.repo.findById(id);
        if (!existing) throw new Error("Product not found");
        return await this.repo.delete(id);
    }

    async toggleStatus(id: string, isActive: boolean) {
        const product = await this.repo.findById(id);
        if (!product) throw new Error("Product not found");

        return await this.repo.update(id, { isActive });
    }

    async updateQuantity(
        id: string,
        type: "increase" | "decrease",
        qty: number,
        variantId?: string
    ) {
        const product = await this.repo.findById(id);
        if (!product) throw new Error("Product not found");

        const change = type === "increase" ? qty : -qty;

        // ✅ CASE 1: Variant stock update
        if (variantId) {
            await ProductModel.updateOne(
                { _id: id, "variants._id": variantId },
                {
                    $inc: {
                        "variants.$.stock": change
                    }
                }
            );
        }
        // ✅ CASE 2: Global stock update
        else {
            await ProductModel.updateOne(
                { _id: id },
                { $inc: { stock: change } }
            );
        }

        return await this.repo.findById(id);
    }

    async searchByVendor(
        vendorId: string,
        search: string,
        page = 1,
        limit = 10
    ) {
        return this.repo.searchByVendor(
            vendorId,
            search,
            page,
            limit
        );
    }

    async getRecentProductsByPincode(pincode: string, limit = 50) {
        if (!pincode?.trim()) {
            throw new Error("pincode is required");
        }

        return this.repo.findRecentByPincode(pincode.trim(), limit);
    }

    async getVendorCouponProducts(
        couponId: any,
        page = 1,
        limit = 10
    ) {
        const coupon = await this.repo.findByCouponId(couponId);

        if (!coupon) {
            throw new Error("Coupon not found");
        }

        const result = await this.repo.getVendorCouponProducts(
            coupon.vendorId.toString(),
            page,
            limit
        );

        return {
            coupon,
            products: result.items,
            total: result.total,
            page: result.page,
            limit: result.limit,
        };
    }

    private isValidTime(time: string): boolean {
        return /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);
    }

    private timeToMinutes(time: string): number {
        let [hours, minutes]: any = time.split(":").map(Number);
        return hours * 60 + minutes;
    }

    private normalizeAvailability(data: any) {
        const availability = data?.availability || {};
        console.log("availability");
        console.log(availability);

        const type = availability.type || "always";

        if (type === "always") {
            return {
                type: "always",
                fromTime: "",
                toTime: "",
                fromMinutes: null,
                toMinutes: null,
            };
        }

        if (type !== "scheduled") {
            throw new Error("Invalid availability type");
        }

        const fromTime = availability.fromTime;
        const toTime = availability.toTime;

        if (!fromTime || !toTime) {
            throw new Error("Availability fromTime and toTime are required");
        }

        if (!this.isValidTime(fromTime) || !this.isValidTime(toTime)) {
            throw new Error("Availability time must be in HH:mm format");
        }

        return {
            type: "scheduled",
            fromTime,
            toTime,
            fromMinutes: this.timeToMinutes(fromTime),
            toMinutes: this.timeToMinutes(toTime),
        };
    }

    async recordView(id: string) {
        if (!mongoose.isValidObjectId(id)) {
            throw new Error("Invalid product ID");
        }

        const product = await this.repo.incrementViewCount(id);
        if (!product) {
            throw new Error("Product not found or inactive");
        }

        return { productId: product._id.toString() };
    }

    private formatProductForCustomer(product: any, rank?: number) {
        const productObj = (product as any).toObject ? (product as any).toObject() : { ...product };

        const customerSellingPrice = productObj.customerSellingPrice ?? productObj.price ?? 0;
        productObj.customerSellingPrice = customerSellingPrice;

        if (Array.isArray(productObj.variants)) {
            productObj.variants = productObj.variants.map((v: any) => ({
                ...v,
                customerSellingPrice: v.customerSellingPrice ?? v.price ?? 0,
            }));
        }

        productObj.viewCount = Number(productObj.viewCount ?? 0);
        productObj.soldCount = Number(productObj.soldCount ?? 0);
        productObj.isAvailableNow = isProductAvailableNow(productObj.availability);

        if (rank !== undefined) {
            productObj.rank = rank;
        }

        return productObj;
    }

    async getMostViewed(query: any = {}) {
        const page = Math.max(Number(query.page) || 1, 1);
        const parsedLimit = Number(query.limit);
        const limit =
            Number.isFinite(parsedLimit) && parsedLimit > 0
                ? Math.min(parsedLimit, 50)
                : 50;
        const skip = (page - 1) * limit;

        const result = await this.repo.findMostViewed({
            limit,
            page,
            pincode: query.pincode,
            vendorId: query.vendorId,
            categoryId: query.categoryId || query.category,
            minViews: query.minViews !== undefined ? Number(query.minViews) : 1,
        });

        const items = result.items.map((product: any, index: number) =>
            this.formatProductForCustomer(product, skip + index + 1)
        );

        return {
            items,
            total: result.total,
            page: result.page,
            limit: result.limit ?? limit,
            totalPages: Math.ceil(result.total / limit) || (result.total > 0 ? 1 : 0),
        };
    }

    async getMostBought(query: any = {}) {
        const page = Math.max(Number(query.page) || 1, 1);
        const parsedLimit = Number(query.limit);
        const limit =
            Number.isFinite(parsedLimit) && parsedLimit > 0
                ? Math.min(parsedLimit, 50)
                : 50;
        const skip = (page - 1) * limit;

        const result = await this.repo.findMostBought({
            limit,
            page,
            pincode: query.pincode,
            vendorId: query.vendorId,
            categoryId: query.categoryId || query.category,
            minSold: query.minSold !== undefined ? Number(query.minSold) : 1,
        });

        const items = result.items.map((product: any, index: number) =>
            this.formatProductForCustomer(product, skip + index + 1)
        );

        return {
            items,
            total: result.total,
            page: result.page,
            limit: result.limit ?? limit,
            totalPages: Math.ceil(result.total / limit) || (result.total > 0 ? 1 : 0),
        };
    }

    async getAdminProducts(query: any = {}) {
        const page = Math.max(Number(query.page) || 1, 1);
        const parsedLimit = Number(query.limit);
        const limit =
            Number.isFinite(parsedLimit) && parsedLimit > 0
                ? Math.min(parsedLimit, 100)
                : 20;

        const filter: Record<string, any> = {};

        if (query.filter && typeof query.filter === "string") {
            try {
                Object.assign(filter, JSON.parse(query.filter));
            } catch {
                throw new Error("Invalid filter JSON");
            }
        }

        if (query.vendorId && mongoose.isValidObjectId(query.vendorId)) {
            filter.vendorId = query.vendorId;
        }
        if (query.category && mongoose.isValidObjectId(query.category)) {
            filter.category = query.category;
        }
        if (query.productCategory && mongoose.isValidObjectId(query.productCategory)) {
            filter.productCategory = query.productCategory;
        }

        if (query.isActive === "true" || query.isActive === true) {
            filter.isActive = true;
        } else if (query.isActive === "false" || query.isActive === false) {
            filter.isActive = false;
        }

        if (query.isFeatured === "true" || query.isFeatured === true) {
            filter.isFeatured = true;
        } else if (query.isFeatured === "false" || query.isFeatured === false) {
            filter.isFeatured = false;
        }

        if (query.isTrending === "true" || query.isTrending === true) {
            filter.isTrending = true;
        } else if (query.isTrending === "false" || query.isTrending === false) {
            filter.isTrending = false;
        }

        if (
            query.isMainCatalogProduct === "true" ||
            query.isMainCatalogProduct === true
        ) {
            filter.isMainCatalogProduct = true;
        } else if (
            query.isMainCatalogProduct === "false" ||
            query.isMainCatalogProduct === false
        ) {
            filter.isMainCatalogProduct = false;
        }

        const search =
            (query.search as string) ||
            (query.searchKeywords as string) ||
            (query.keyword as string) ||
            "";

        if (search.trim()) {
            const regex = new RegExp(escapeRegex(search.trim()), "i");
            const searchConditions = [
                { name: regex },
                { searchKeywords: regex },
                { description: regex },
                { slug: regex },
            ];
            if (filter.$or) {
                filter.$and = filter.$and || [];
                filter.$and.push({ $or: filter.$or }, { $or: searchConditions });
                delete filter.$or;
            } else {
                filter.$or = searchConditions;
            }
        }

        const allowedSortFields = new Set([
            "createdAt",
            "updatedAt",
            "name",
            "price",
            "stock",
            "soldCount",
            "viewCount",
        ]);
        const sortBy = allowedSortFields.has(String(query.sortBy))
            ? String(query.sortBy)
            : "createdAt";
        const sortOrder: 1 | -1 = query.sortOrder === "asc" ? 1 : -1;

        return await this.repo.findAllForAdmin(filter, page, limit, {
            [sortBy]: sortOrder,
            _id: sortOrder,
        });
    }

    async getAdminProductById(id: string) {
        if (!mongoose.isValidObjectId(id)) {
            throw new Error("Invalid product ID");
        }
        const product = await this.repo.findByIdPopulated(id);
        if (!product) {
            throw new Error("Product not found");
        }
        return product;
    }

    async updateAdminProduct(id: string, data: Partial<IProduct>) {
        if (!mongoose.isValidObjectId(id)) {
            throw new Error("Invalid product ID");
        }
        await this.update(id, data);
        return await this.repo.findByIdPopulated(id);
    }

    async updateProductStatusFlags(
        id: string,
        flags: {
            isActive?: boolean | undefined;
            status?: "active" | "inactive" | undefined;
            isFeatured?: boolean | undefined;
            isTrending?: boolean | undefined;
            isMainCatalogProduct?: boolean | undefined;
        }
    ) {
        if (!mongoose.isValidObjectId(id)) {
            throw new Error("Invalid product ID");
        }

        const existing = await this.repo.findById(id);
        if (!existing) {
            throw new Error("Product not found");
        }

        const updatePayload: Partial<IProduct> = {};

        if (flags.status !== undefined) {
            updatePayload.isActive = flags.status === "active";
        }
        if (flags.isActive !== undefined) {
            updatePayload.isActive = flags.isActive;
        }
        if (flags.isFeatured !== undefined) {
            updatePayload.isFeatured = flags.isFeatured;
        }
        if (flags.isTrending !== undefined) {
            updatePayload.isTrending = flags.isTrending;
        }
        if (flags.isMainCatalogProduct !== undefined) {
            updatePayload.isMainCatalogProduct = flags.isMainCatalogProduct;
        }

        await this.repo.update(id, updatePayload);
        return await this.repo.findByIdPopulated(id);
    }

    async bulkToggleStatus(productIds: string[], isActive: boolean) {
        return await this.repo.bulkUpdateActiveStatus(productIds, isActive);
    }
}
