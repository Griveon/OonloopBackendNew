import mongoose, { Schema, Model } from "mongoose";
import type { IProduct, IProductImage, IProductVariant, IProductAttributes, IGSTDetails, IProductVideo, IOptimizedImage } from "../interfaces/product.interface.js";

const optimizedImageSchema = new Schema<IOptimizedImage>(
    {
        url: { type: String, required: true },
        width: { type: Number, required: true },
        height: { type: Number, required: true },
        format: { type: String, default: "webp" },
        size: { type: Number, required: true },
    },
    { _id: false }
);

const imageSchema = new Schema<IProductImage>(
    {
        url: { type: String, required: true },
        name: { type: String, default: "" },
        alt: { type: String, default: "" },
        isPrimary: { type: Boolean, default: false },
        position: { type: Number, default: 0 },
    },
    { _id: false }
);

const availabilitySchema = new Schema(
    {
        type: {
            type: String,
            enum: ["always", "scheduled"],
            default: "always",
            index: true,
        },
        fromTime: {
            type: String,
            default: "",
        },
        toTime: {
            type: String,
            default: "",
        },
        fromMinutes: {
            type: Number,
            default: null,
        },
        toMinutes: {
            type: Number,
            default: null,
        },
    },
    { _id: false }
);

const additionalHandlingSnapshotSchema = new Schema(
    {
        enabled: {
            type: Boolean,
            default: false,
        },
        percentage: {
            type: Number,
            default: 0,
            min: 0,
        },
        maxAmount: {
            type: Number,
            default: 0,
            min: 0,
        },
        amount: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    { _id: false }
);

const variantSchema = new Schema<IProductVariant>(
    {
        sourceVariantId: { type: Schema.Types.ObjectId, index: true },
        attributes: { type: Map, of: Schema.Types.Mixed },
        images: [imageSchema],
        unit: { type: Schema.Types.ObjectId, ref: "Unit", index: true },
        unitValue: { type: Number, min: 0 },
        stock: { type: Number, default: 0 },
        sku: { type: String },
        price: { type: Number },
        customerSellingPrice: { type: Number, min: 0 },
        mrp: { type: Number },
        productHandlingCharges: {
            type: Number,
            default: 0,
            min: 0,
        },
        productHandling: {
            type: Number,
            default: 0,
            min: 0,
        },
        additionalHandling: {
            type: additionalHandlingSnapshotSchema,
            default: () => ({
                enabled: false,
                percentage: 0,
                maxAmount: 0,
                amount: 0,
            }),
        },
        productSpecification: {
            type: String,
            default: "",
            trim: true,
        },
    },
    { _id: true }
);

const attributesSchema = new Schema<IProductAttributes>(
    {
        brand: { type: Schema.Types.ObjectId, ref: "Brand", index: true },
        material: { type: String },
        pattern: { type: String },
        sleeveLength: { type: String },
        fit: { type: String },
    },
    { _id: false }
);

const gstSchema = new Schema<IGSTDetails>(
    {
        gstRuleId: { type: Schema.Types.ObjectId, ref: "GSTRule" },
        hsnCode: { type: String },
        gstPercent: { type: Number },
        gstAmount: { type: Number },
        priceIncludingGST: { type: Number },
    },
    { _id: false }
);

const videoSchema = new Schema<IProductVideo>(
    {
        url: { type: String, required: true },
        name: { type: String, default: "" },
        type: { type: String, default: "" },
        isPrimary: { type: Boolean, default: false },
        position: { type: Number, default: 0 },
    },
    { _id: false }
);

const productSchema = new Schema<IProduct>(
    {
        vendorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        productCategory: { type: Schema.Types.ObjectId, ref: "ProductCategory", required: true, index: true },
        category: { type: Schema.Types.ObjectId, ref: "VendorCategory", required: true, index: true },
        name: { type: String, required: true },
        description: { type: String, default: "" },
        variants: [variantSchema],
        attributes: attributesSchema,
        images: { type: [imageSchema] },
        videos: { type: [videoSchema] },
        coverImage: {
            type: optimizedImageSchema,
            default: null,
        },
        mrp: { type: Number, default: 0 },
        price: { type: Number, min: 0 },
        customerSellingPrice: { type: Number, min: 0 },
        productHandlingCharges: { type: Number, default: 0, min: 0 },
        productHandling: { type: Number, default: 0, min: 0 },
        additionalHandling: {
            type: additionalHandlingSnapshotSchema,
            default: () => ({
                enabled: false,
                percentage: 0,
                maxAmount: 0,
                amount: 0,
            }),
        },
        stock: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true },
        isFeatured: { type: Boolean, default: false },
        isTrending: { type: Boolean, default: false },
        returnable: { type: Boolean, default: true },
        ribbon: { type: Schema.Types.ObjectId, ref: "Ribbon" },
        unit: { type: Schema.Types.ObjectId, ref: "Unit" },
        minQty: { type: Number, default: 1 },
        slug: { type: String, required: true, unique: true },
        gst: gstSchema,
        searchKeywords: {
            type: [String],
            default: [],
        },
        availability: {
            type: availabilitySchema,
            default: () => ({
                type: "always",
                fromTime: "",
                toTime: "",
                fromMinutes: null,
                toMinutes: null,
            }),
        },
        isMainCatalogProduct: {
            type: Boolean,
            default: true,
            index: true,
        },
        viewCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        soldCount: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    { timestamps: true }
);

productSchema.path("variants").validate(function (variants: any[]) {
    const ids = (variants || []).map((variant) => variant?._id?.toString()).filter(Boolean);
    return ids.length === new Set(ids).size;
}, "Variant IDs must be unique within a product");

productSchema.virtual("totalStock").get(function () {
    if (!this.variants || this.variants.length === 0) return this.stock;
    return this.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
});

productSchema.index({
    name: "text",
    description: "text",
    slug: "text",
    searchKeywords: "text",
});
productSchema.index({
    isActive: 1,
    isMainCatalogProduct: 1,
});

productSchema.index({
    category: 1,
    isActive: 1,
});

productSchema.index({
    productCategory: 1,
    isActive: 1,
});

productSchema.index({
    searchKeywords: 1,
});

productSchema.index({
    isActive: 1,
    viewCount: -1,
    _id: 1,
});

productSchema.index({
    isActive: 1,
    soldCount: -1,
    _id: 1,
});

productSchema.index({
    vendorId: 1,
    isActive: 1,
});

productSchema.index({
    isActive: 1,
    createdAt: -1,
});

productSchema.index({
    vendorId: 1,
    createdAt: -1,
});

productSchema.index({
    category: 1,
    isActive: 1,
    createdAt: -1,
});

productSchema.index({
    productCategory: 1,
    isActive: 1,
    createdAt: -1,
});
export const ProductModel: Model<IProduct> = mongoose.model<IProduct>("Product", productSchema);
