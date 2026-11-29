import { Types } from "mongoose";

// Variant interface with images
export interface IProductVariant {
    _id?: Types.ObjectId;
    /** Original variant identity when this variant was cloned/re-keyed. */
    sourceVariantId?: Types.ObjectId;
    attributes: Record<string, any>;
    images?: IProductImage[];          // Each variant can have multiple images
    unit?: Types.ObjectId;
    unitValue?: number;
    stock?: number;
    sku?: string;
    price?: number;
    customerSellingPrice?: number;
    mrp?: number;
    productSpecification?: any;
    productHandlingCharges?: any;
    productHandling?: number;
    additionalHandling?: IAdditionalHandlingSnapshot;
}

export interface IAdditionalHandlingSnapshot {
    enabled: boolean;
    percentage: number;
    maxAmount: number;
    amount: number;
}
export interface IProductVideo {
    productId?: Types.ObjectId;
    url: string;
    name?: string;
    type?: string;
    isPrimary?: boolean;
    position?: number;
    createdAt?: Date;
    updatedAt?: Date;
}
// Reusable optimized image interface
export interface IOptimizedImage {
    url: string;
    width: number;
    height: number;
    format: string;
    size: number;
}

// Product image interface
export interface IProductImage {
    productId?: Types.ObjectId;        // Optional here, used if images are stored separately
    url: string;
    name?: string;
    alt?: string;
    isPrimary?: boolean;               // Main image
    position?: number;                 // Order in gallery
    createdAt?: Date;
    updatedAt?: Date;
}

// Product attributes interface
export interface IProductAttributes {
    brand?: Types.ObjectId;
    material?: string;
    pattern?: string;
    sleeveLength?: string;
    fit?: string;
}

// GST details interface
export interface IGSTDetails {
    gstRuleId: Types.ObjectId;
    hsnCode: string;
    gstPercent: number;
    gstAmount: number;
    priceIncludingGST: number;
}

// Main product interface
export interface IProduct {
    vendorId: Types.ObjectId;
    productCategory: Types.ObjectId;
    category: Types.ObjectId;
    name: string;
    description?: string;
    variants?: IProductVariant[];
    attributes?: IProductAttributes;
    images: IProductImage[];
    videos: IProductVideo[],
    coverImage?: IOptimizedImage | null;
    mrp?: number;
    price?: number;
    customerSellingPrice?: number;
    productHandlingCharges?: number;
    productHandling?: number;
    additionalHandling?: IAdditionalHandlingSnapshot;
    stock?: number;
    isActive?: boolean;
    isFeatured?: boolean;
    isTrending?: boolean;
    isMainCatalogProduct: boolean;
    returnable?: boolean;
    ribbon?: Types.ObjectId;
    unit?: Types.ObjectId;
    minQty?: number;
    slug: string;
    gst?: IGSTDetails;
    viewCount?: number;
    soldCount?: number;
    availability: any;
    searchKeywords?: string[];
}

export type ProductAvailabilityType = "always" | "scheduled";

export interface IProductAvailability {
    type: ProductAvailabilityType;
    fromTime?: string;      // HH:mm
    toTime?: string;        // HH:mm
    fromMinutes?: number;   // calculated backend
    toMinutes?: number;     // calculated backend
}

/**
 * Resolves the effective listing cover URL for a product,
 * using the optimized coverImage URL when present, or falling back
 * to the primary gallery image (or first gallery image).
 */
export function getProductCoverImageUrl(product: {
    coverImage?: IOptimizedImage | null;
    images?: IProductImage[];
}): string | null {
    if (product.coverImage?.url) {
        return product.coverImage.url;
    }
    const primary = (product.images || []).find((img) => img.isPrimary);
    return primary?.url || product.images?.[0]?.url || null;
}

/**
 * Resolves the effective product detail image URL for a product,
 * using the original primary gallery image (or first gallery image)
 * stored in Cloudflare R2.
 */
export function getProductDetailImageUrl(product: {
    images?: IProductImage[];
}): string | null {
    const primary = (product.images || []).find((img) => img.isPrimary);
    return primary?.url || product.images?.[0]?.url || null;
}
