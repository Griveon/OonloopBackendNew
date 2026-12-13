import { z } from "zod";

export const optimizedImageValidationSchema = z.object({
    url: z.string(),
    width: z.number(),
    height: z.number(),
    format: z.string(),
    size: z.number(),
});

export const createProductSchema = z.object({
    vendorId: z.string().length(24),
    category: z.string().length(24),
    productCategory: z.string().length(24),
    name: z.string().min(2),
    description: z.string().optional(),
    variants: z.array(z.any()).optional(),
    attributes: z.any().optional(),
    images: z.array(z.object({
        url: z.string(),
        name: z.string().optional(),
        alt: z.string().optional(),
        isPrimary: z.boolean().optional(),
        position: z.number().optional(),
    })).optional(),
    coverImage: optimizedImageValidationSchema.nullable().optional(),
    mrp: z.number().optional(),
    price: z.number().optional(),
    customerSellingPrice: z.number().optional(),
    productHandlingCharges: z.number().min(0).optional(),
    productHandling: z.number().min(0).optional(),
    stock: z.number().optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isTrending: z.boolean().optional(),
    returnable: z.boolean().optional(),
    ribbon: z.string().length(24).optional(),
    unit: z.string().length(24).optional(),
    minQty: z.number().optional(),
    slug: z.string().min(2),
    gst: z.any().optional(),
    searchKeywords: z.union([z.array(z.string()), z.string()]).optional(),
});

export const adminProductStatusSchema = z
    .object({
        isActive: z.boolean().optional(),
        status: z.enum(["active", "inactive"]).optional(),
        isFeatured: z.boolean().optional(),
        isTrending: z.boolean().optional(),
        isMainCatalogProduct: z.boolean().optional(),
    })
    .refine(
        (data) =>
            data.isActive !== undefined ||
            data.status !== undefined ||
            data.isFeatured !== undefined ||
            data.isTrending !== undefined ||
            data.isMainCatalogProduct !== undefined,
        {
            message:
                "At least one status field (isActive, status, isFeatured, isTrending, isMainCatalogProduct) is required",
        }
    );

export const adminBulkProductStatusSchema = z.object({
    productIds: z
        .array(z.string().length(24, "Each productId must be 24 characters"))
        .min(1, "At least one productId is required")
        .max(100, "Maximum 100 products per bulk update"),
    isActive: z.boolean(),
});
