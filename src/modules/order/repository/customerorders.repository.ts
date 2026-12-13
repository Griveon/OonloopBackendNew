// src/modules/order/repository/customerorders.repository.ts

import mongoose from "mongoose";
import { OrderVendorModel } from "../../vendororder/models/vendororder.model.js";
import { VendorProfileModel } from "../../vendorprofile/models/vendorprofile.model.js";

export interface ICustomerShopStatItem {
    vendorId: string | null;
    vendorType: "system" | "custom";
    storeName: string;
    storeLogo: string | null;
    orderCount: number;
    totalSpend: number;
    lastOrderedAt: Date | null;
}

export interface ICustomerShopOrderStats {
    totalShops: number;
    totalShopOrders: number;
    totalOrders: number;
    totalSpend: number;
    displayText: string;
    shops: ICustomerShopStatItem[];
}

export function formatOrderedShopsText(totalShops: number): string {
    if (totalShops <= 0) {
        return "You haven't ordered from any shops yet";
    }
    return totalShops === 1
        ? "You ordered from 1 shop"
        : `You ordered from ${totalShops} shops`;
}

export class CustomerOrderRepository {
    async findCustomerOrderWithDeliveryOtp(
        orderId: string,
        userId: string
    ) {
        const query: any = {
            user: userId,
            isActive: true,
        };

        /**
         * Supports:
         * 1. OrderVendor _id
         * 2. Parent Order _id
         * 3. orderNumber
         * 4. vendorOrderNumber
         */
        if (mongoose.Types.ObjectId.isValid(orderId)) {
            query.$or = [
                { _id: orderId },
                { parentOrder: orderId },
            ];
        } else {
            query.$or = [
                { orderNumber: orderId },
                { vendorOrderNumber: orderId },
            ];
        }

        return await OrderVendorModel.findOne(query)
            .select("+customerVerification.deliveryOtp")
            .populate(
                "user",
                "firstName lastName mobileNumber"
            )
            .populate(
                "vendor",
                "firstName lastName mobileNumber shopName businessName"
            )
            .populate("driver")
            .populate("parentOrder")
            .populate("items.product");
    }

    async updateCustomerDeliveryOtp(
        orderId: any,
        deliveryOtp: string
    ) {
        return await OrderVendorModel.findOneAndUpdate(
            {
                _id: orderId,
                isActive: true,
            },
            {
                $set: {
                    "customerVerification.deliveryOtp": deliveryOtp,
                    "customerVerification.otpVerified": false,
                },
                $push: {
                    trackingHistory: {
                        title: "Customer delivery OTP generated",
                        status: "customer_verification_pending",
                        remark: "Delivery OTP generated for customer verification",
                        updatedByRole: "system",
                        updatedAt: new Date(),
                    },
                },
            },
            {
                new: true,
                runValidators: true,
            }
        )
            .select("+customerVerification.deliveryOtp")
            .populate(
                "user",
                "firstName lastName mobileNumber"
            )
            .populate(
                "vendor",
                "firstName lastName mobileNumber shopName businessName"
            )
            .populate("driver")
            .populate("parentOrder")
            .populate("items.product");
    }

    async getCustomerShopOrderStats(
        userId: string,
        options?: {
            includeCancelled?: boolean | undefined;
            includePending?: boolean | undefined;
            includeShopsList?: boolean | undefined;
            limit?: number | undefined;
        }
    ): Promise<ICustomerShopOrderStats> {
        const excludedStatuses: string[] = [];
        if (!options?.includePending) {
            excludedStatuses.push("pending");
        }
        if (!options?.includeCancelled) {
            excludedStatuses.push("cancelled");
        }

        const matchStage: Record<string, any> = {
            user: new mongoose.Types.ObjectId(userId),
            isActive: true,
        };

        if (excludedStatuses.length > 0) {
            matchStage.status = { $nin: excludedStatuses };
        }

        const shopGroups: any[] = await OrderVendorModel.aggregate([
            { $match: matchStage },
            {
                $addFields: {
                    normalizedVendorType: {
                        $ifNull: ["$vendorType", "system"],
                    },
                },
            },
            {
                $addFields: {
                    shopKey: {
                        $cond: [
                            { $eq: ["$normalizedVendorType", "custom"] },
                            {
                                $concat: [
                                    "custom:",
                                    {
                                        $ifNull: [
                                            "$customVendor.externalVendorId",
                                            { $ifNull: ["$customVendor.name", "unknown"] },
                                        ],
                                    },
                                ],
                            },
                            { $toString: "$vendor" },
                        ],
                    },
                },
            },
            {
                $group: {
                    _id: "$shopKey",
                    vendor: { $first: "$vendor" },
                    vendorType: { $first: "$normalizedVendorType" },
                    customVendor: { $first: "$customVendor" },
                    orderCount: { $sum: 1 },
                    parentOrderIds: { $addToSet: "$parentOrder" },
                    totalSpend: { $sum: { $ifNull: ["$totalAmount", 0] } },
                    lastOrderedAt: { $max: "$createdAt" },
                },
            },
            { $sort: { lastOrderedAt: -1 } },
        ]);

        const totalShops = shopGroups.length;
        const totalShopOrders = shopGroups.reduce(
            (sum, g) => sum + Number(g.orderCount || 0),
            0
        );
        const totalSpend =
            Math.round(
                shopGroups.reduce((sum, g) => sum + Number(g.totalSpend || 0), 0) * 100
            ) / 100;

        const parentOrderIdSet = new Set<string>();
        for (const group of shopGroups) {
            for (const poId of group.parentOrderIds || []) {
                if (poId) parentOrderIdSet.add(poId.toString());
            }
        }

        let shops: ICustomerShopStatItem[] = [];
        if (options?.includeShopsList !== false && shopGroups.length > 0) {
            const limit = Math.max(1, Number(options?.limit || 50));
            const slicedGroups = shopGroups.slice(0, limit);

            const systemVendorIds = slicedGroups
                .filter((g) => g.vendorType !== "custom" && g.vendor)
                .map((g) => g.vendor);

            const vendorProfiles: any[] =
                systemVendorIds.length > 0
                    ? await VendorProfileModel.find({
                          user: { $in: systemVendorIds },
                      })
                          .select("user storeName storeLogo")
                          .lean()
                    : [];

            const profileByUserId = new Map<string, any>(
                vendorProfiles.map((vp) => [vp.user.toString(), vp])
            );

            shops = slicedGroups.map((g) => {
                if (g.vendorType === "custom") {
                    return {
                        vendorId: g.customVendor?.externalVendorId || null,
                        vendorType: "custom",
                        storeName: g.customVendor?.name || "External Shop",
                        storeLogo: null,
                        orderCount: Number(g.orderCount || 0),
                        totalSpend:
                            Math.round(Number(g.totalSpend || 0) * 100) / 100,
                        lastOrderedAt: g.lastOrderedAt || null,
                    };
                }

                const vendorIdStr = g.vendor ? g.vendor.toString() : null;
                const vp = vendorIdStr ? profileByUserId.get(vendorIdStr) : null;
                return {
                    vendorId: vendorIdStr,
                    vendorType: "system",
                    storeName: vp?.storeName || "Shop",
                    storeLogo: vp?.storeLogo?.url || null,
                    orderCount: Number(g.orderCount || 0),
                    totalSpend:
                        Math.round(Number(g.totalSpend || 0) * 100) / 100,
                    lastOrderedAt: g.lastOrderedAt || null,
                };
            });
        }

        return {
            totalShops,
            totalShopOrders,
            totalOrders: parentOrderIdSet.size,
            totalSpend,
            displayText: formatOrderedShopsText(totalShops),
            shops,
        };
    }
}