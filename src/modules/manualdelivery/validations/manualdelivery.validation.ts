import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const geoCoordinateSchema = z.object({
    latitude: z
        .number()
        .min(-90, "Latitude must be between -90 and 90")
        .max(90, "Latitude must be between -90 and 90"),
    longitude: z
        .number()
        .min(-180, "Longitude must be between -180 and 180")
        .max(180, "Longitude must be between -180 and 180"),
});

export const customerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Customer name must be at least 2 characters")
        .max(100, "Customer name must not exceed 100 characters"),
    mobileNumber: z
        .string()
        .trim()
        .regex(/^[0-9]{10,15}$/, "Mobile number must be 10 to 15 digits"),
    countryCode: z
        .string()
        .trim()
        .regex(/^\+[0-9]{1,4}$/, "Invalid country code, e.g. +91")
        .default("+91"),
    customerId: z
        .string()
        .regex(objectIdRegex, "Invalid customerId format")
        .optional()
        .nullable(),
});

export const dropoffSchema = z.object({
    addressLine1: z
        .string()
        .trim()
        .min(2, "Address line 1 is required")
        .max(255, "Address line 1 must not exceed 255 characters"),
    addressLine2: z
        .string()
        .trim()
        .max(255, "Address line 2 must not exceed 255 characters")
        .optional(),
    area: z
        .string()
        .trim()
        .max(100, "Area must not exceed 100 characters")
        .optional(),
    city: z
        .string()
        .trim()
        .max(100, "City must not exceed 100 characters")
        .optional(),
    state: z
        .string()
        .trim()
        .max(100, "State must not exceed 100 characters")
        .optional(),
    postalCode: z
        .string()
        .trim()
        .max(20, "Postal code must not exceed 20 characters")
        .optional(),
    country: z
        .string()
        .trim()
        .max(100, "Country must not exceed 100 characters")
        .default("India"),
    landmark: z
        .string()
        .trim()
        .max(150, "Landmark must not exceed 150 characters")
        .optional(),
    latitude: z
        .union([
            z.number().min(-90).max(90),
            z.string().trim().regex(/^-?\d+(\.\d+)?$/).transform(Number),
        ])
        .optional()
        .nullable(),
    longitude: z
        .union([
            z.number().min(-180).max(180),
            z.string().trim().regex(/^-?\d+(\.\d+)?$/).transform(Number),
        ])
        .optional()
        .nullable(),
    formattedAddress: z
        .string()
        .trim()
        .max(500, "Formatted address must not exceed 500 characters")
        .optional(),
    mapLink: z
        .string()
        .trim()
        .optional()
        .nullable(),
});

// POST /manual-deliveries
export const createManualDeliverySchema = z.object({
    customer: customerSchema,
    dropoff: dropoffSchema,
    customerNotes: z
        .string()
        .trim()
        .max(1000, "Customer notes must not exceed 1000 characters")
        .optional(),
    vendorId: z
        .string()
        .regex(objectIdRegex, "Invalid vendorId format")
        .optional(),
});

// PATCH /manual-deliveries/:id
export const updateManualDeliverySchema = z.object({
    customer: customerSchema.partial().optional(),
    dropoff: dropoffSchema.partial().optional(),
    customerNotes: z
        .string()
        .trim()
        .max(1000, "Customer notes must not exceed 1000 characters")
        .optional(),
});

// POST /manual-deliveries/:id/assign-driver
export const assignDriverSchema = z.object({
    driverId: z
        .string()
        .regex(objectIdRegex, "Valid driverId is required"),
});

// POST /manual-deliveries/:id/cancel
export const cancelDeliverySchema = z.object({
    reason: z
        .string()
        .trim()
        .max(300, "Cancellation reason must not exceed 300 characters")
        .optional(),
});

const flexLatSchema = z
    .union([
        z.number().min(-90).max(90),
        z.string().trim().transform((val, ctx) => {
            if (!val) return undefined;
            const num = Number(val);
            if (Number.isNaN(num) || num < -90 || num > 90) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Invalid latitude",
                });
                return z.NEVER;
            }
            return num;
        }),
    ])
    .nullable()
    .optional();

const flexLngSchema = z
    .union([
        z.number().min(-180).max(180),
        z.string().trim().transform((val, ctx) => {
            if (!val) return undefined;
            const num = Number(val);
            if (Number.isNaN(num) || num < -180 || num > 180) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Invalid longitude",
                });
                return z.NEVER;
            }
            return num;
        }),
    ])
    .nullable()
    .optional();

// POST /manual-deliveries/calculate-distance
export const calculateDistanceSchema = z
    .object({
        pickup: z
            .union([
                z.string().trim(),
                z.object({
                    latitude: flexLatSchema,
                    longitude: flexLngSchema,
                    mapLink: z.string().trim().optional().nullable(),
                    mapUrl: z.string().trim().optional().nullable(),
                    addressLine1: z.string().trim().optional(),
                    formattedAddress: z.string().trim().optional(),
                }).passthrough(),
            ])
            .optional(),
        dropoff: z
            .union([
                z.string().trim(),
                z.object({
                    latitude: flexLatSchema,
                    longitude: flexLngSchema,
                    mapLink: z.string().trim().optional().nullable(),
                    mapUrl: z.string().trim().optional().nullable(),
                    addressLine1: z.string().trim().optional(),
                    formattedAddress: z.string().trim().optional(),
                }).passthrough(),
            ])
            .optional(),
        mapLink: z.string().trim().optional().nullable(),
        mapUrl: z.string().trim().optional().nullable(),
        dropoffAddress: z
            .object({
                latitude: flexLatSchema,
                longitude: flexLngSchema,
                mapLink: z.string().trim().optional().nullable(),
                mapUrl: z.string().trim().optional().nullable(),
                addressLine1: z.string().trim().optional(),
                formattedAddress: z.string().trim().optional(),
            })
            .passthrough()
            .optional(),
    })
    .refine(
        (data) => {
            const hasRootMapLink = Boolean(data.mapLink || data.mapUrl);
            const dropoffStr =
                typeof data.dropoff === "string" && data.dropoff.length > 0;
            const dropoffObj =
                typeof data.dropoff === "object" && data.dropoff !== null;
            const hasDropoffCoords =
                dropoffObj &&
                typeof (data.dropoff as any).latitude === "number" &&
                typeof (data.dropoff as any).longitude === "number";
            const hasDropoffMapLink =
                dropoffObj &&
                Boolean(
                    (data.dropoff as any).mapLink ||
                    (data.dropoff as any).mapUrl ||
                    (/(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(
                        (data.dropoff as any).addressLine1 || ""
                    )) ||
                    (/(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(
                        (data.dropoff as any).formattedAddress || ""
                    ))
                );
            const hasDropoffAddressCoords =
                typeof data.dropoffAddress?.latitude === "number" &&
                typeof data.dropoffAddress?.longitude === "number";
            const hasDropoffAddressMapLink =
                Boolean(
                    data.dropoffAddress?.mapLink ||
                    data.dropoffAddress?.mapUrl ||
                    (/(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(
                        data.dropoffAddress?.addressLine1 || ""
                    )) ||
                    (/(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(
                        data.dropoffAddress?.formattedAddress || ""
                    ))
                );

            return (
                hasRootMapLink ||
                dropoffStr ||
                hasDropoffCoords ||
                hasDropoffMapLink ||
                hasDropoffAddressCoords ||
                hasDropoffAddressMapLink
            );
        },
        {
            message:
                "Either dropoff coordinates (latitude and longitude) or a valid mapLink must be provided",
        }
    );

// Driver endpoints
export const driverStatusUpdateSchema = z.object({
    status: z.enum([
        "PICKED_UP",
        "OUT_FOR_DELIVERY",
        "REACHED",
        "DELIVERED",
        "FAILED",
    ]),
    remark: z
        .string()
        .trim()
        .max(500, "Remark must not exceed 500 characters")
        .optional(),
    failureReason: z
        .string()
        .trim()
        .max(500, "Failure reason must not exceed 500 characters")
        .optional(),
});

export const driverRejectSchema = z.object({
    reason: z
        .string()
        .trim()
        .max(500, "Rejection reason must not exceed 500 characters")
        .optional(),
});
