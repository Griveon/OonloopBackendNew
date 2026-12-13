import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { OrderVendorModel } from "../modules/vendororder/models/vendororder.model.js";
import { VendorProfileModel } from "../modules/vendorprofile/models/vendorprofile.model.js";
import {
    CustomerOrderRepository,
    formatOrderedShopsText,
} from "../modules/order/repository/customerorders.repository.js";
import { CustomerOrderService } from "../modules/order/services/customerorders.service.js";
import { UserDashboardService } from "../modules/userprofile/services/userdashboard.service.js";
import { OrderService } from "../modules/order/services/order.service.js";

test("Customer Shop Order Stats (total shops ordered from)", async (t) => {
    const origAggregate = OrderVendorModel.aggregate;
    const origVendorFind = VendorProfileModel.find;

    t.after(() => {
        (OrderVendorModel as any).aggregate = origAggregate;
        (VendorProfileModel as any).find = origVendorFind;
    });

    const userId = new Types.ObjectId().toString();
    const vendor1 = new Types.ObjectId();
    const vendor2 = new Types.ObjectId();
    const orderA = new Types.ObjectId();
    const orderB = new Types.ObjectId();
    const orderC = new Types.ObjectId();

    await t.test("1. Computes distinct shops, repeat orders, custom vendors, and displayText", async () => {
        let capturedMatch: any = null;
        (OrderVendorModel as any).aggregate = async (pipeline: any[]) => {
            capturedMatch = pipeline[0]?.$match;
            return [
                {
                    _id: vendor1.toString(),
                    vendor: vendor1,
                    vendorType: "system",
                    orderCount: 3, // bought 3 times from shop 1
                    parentOrderIds: [orderA, orderB],
                    totalSpend: 950.5,
                    lastOrderedAt: new Date("2026-12-03T10:00:00Z"),
                },
                {
                    _id: vendor2.toString(),
                    vendor: vendor2,
                    vendorType: "system",
                    orderCount: 1,
                    parentOrderIds: [orderB],
                    totalSpend: 250,
                    lastOrderedAt: new Date("2026-12-02T10:00:00Z"),
                },
                {
                    _id: "custom:Local Bakery",
                    vendor: null,
                    vendorType: "custom",
                    customVendor: { name: "Local Bakery", externalVendorId: "" },
                    orderCount: 1,
                    parentOrderIds: [orderC],
                    totalSpend: 120,
                    lastOrderedAt: new Date("2026-12-01T10:00:00Z"),
                },
            ];
        };

        (VendorProfileModel as any).find = () => ({
            select: () => ({
                lean: async () => [
                    {
                        user: vendor1,
                        storeName: "Sharma Kirana",
                        storeLogo: { url: "https://cdn.example/sharma.png" },
                    },
                    {
                        user: vendor2,
                        storeName: "Fresh Mart",
                        storeLogo: { url: "https://cdn.example/fresh.png" },
                    },
                ],
            }),
        });

        const service = new CustomerOrderService();
        const result = await service.getCustomerShopOrderStats(userId);

        assert.deepEqual(capturedMatch.status, { $nin: ["pending", "cancelled"] });
        assert.equal(result.totalShops, 3);
        assert.equal(result.totalShopOrders, 5);
        assert.equal(result.totalOrders, 3);
        assert.equal(result.totalSpend, 1320.5);
        assert.equal(result.displayText, "You ordered from 3 shops");
        assert.equal(result.shops.length, 3);
        assert.equal(result.shops[0]?.storeName, "Sharma Kirana");
        assert.equal(result.shops[0]?.orderCount, 3);
        assert.equal(result.shops[2]?.storeName, "Local Bakery");
        assert.equal(result.shops[2]?.vendorType, "custom");
    });

    await t.test("2. Respects includeCancelled and includePending flags", async () => {
        let capturedMatch: any = null;
        (OrderVendorModel as any).aggregate = async (pipeline: any[]) => {
            capturedMatch = pipeline[0]?.$match;
            return [];
        };

        const repo = new CustomerOrderRepository();
        const empty = await repo.getCustomerShopOrderStats(userId, {
            includeCancelled: true,
            includePending: true,
        });

        assert.equal(capturedMatch.status, undefined);
        assert.equal(empty.totalShops, 0);
        assert.equal(empty.displayText, "You haven't ordered from any shops yet");
    });

    await t.test("3. Singular and plural displayText formatting", () => {
        assert.equal(formatOrderedShopsText(0), "You haven't ordered from any shops yet");
        assert.equal(formatOrderedShopsText(1), "You ordered from 1 shop");
        assert.equal(formatOrderedShopsText(5), "You ordered from 5 shops");
    });

    await t.test("4. UserDashboardService includes totalShops in stats", async () => {
        const dashService: any = new UserDashboardService();
        dashService.repo = {
            getProfile: async () => ({ _id: new Types.ObjectId(), user: userId }),
            getWishlist: async () => ({ items: [{}, {}] }),
            getCart: async () => ({ items: [{}] }),
            getOrderStats: async () => ({ orderCount: 7, totalSpend: 1800 }),
            getRecentOrders: async () => [],
        };
        dashService.customerOrderRepo = {
            getCustomerShopOrderStats: async () => ({
                totalShops: 5,
                totalShopOrders: 8,
                totalOrders: 7,
                totalSpend: 1800,
                displayText: "You ordered from 5 shops",
                shops: [],
            }),
        };

        const dash = await dashService.getDashboard(userId);
        assert.equal(dash.stats.orders, 7);
        assert.equal(dash.stats.wishlist, 2);
        assert.equal(dash.stats.cart, 1);
        assert.equal(dash.stats.totalShops, 5);
        assert.equal(dash.stats.totalShopOrders, 8);
        assert.equal(dash.stats.shopsSummaryText, "You ordered from 5 shops");
    });

    await t.test("5. OrderService.getUserOrders attaches totalShops without breaking pagination", async () => {
        const orderService: any = new OrderService();
        orderService.repo = {
            findByUser: async () => ({
                items: [{ _id: orderA }],
                total: 1,
                page: 1,
                limit: 10,
                totalPages: 1,
            }),
        };
        orderService.customerOrderRepository = {
            getCustomerShopOrderStats: async () => ({
                totalShops: 3,
                totalShopOrders: 4,
                totalOrders: 3,
                totalSpend: 900,
                displayText: "You ordered from 3 shops",
                shops: [],
            }),
        };

        const res = await orderService.getUserOrders(userId, 1, 10);
        assert.equal(res.items.length, 1);
        assert.equal(res.total, 1);
        assert.equal(res.totalShops, 3);
        assert.equal(res.totalShopOrders, 4);
        assert.equal(res.shopsSummaryText, "You ordered from 3 shops");
    });
});
