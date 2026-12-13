import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import {
    AdminRiderOrdersService,
    normalizeAdminOrderBucket,
    normalizeAdminRiderTab,
} from "../modules/order/services/adminriderorders.service.js";
import {
    buildRiderBucketCondition,
    classifyRiderOrderBucket,
    isRiderOrderCompleted,
} from "../modules/order/repository/adminriderorders.repository.js";
import { OrderVendorModel } from "../modules/vendororder/models/vendororder.model.js";
import { VendorProfileModel } from "../modules/vendorprofile/models/vendorprofile.model.js";
import { DriverProfileModel } from "../modules/driverprofile/models/driverprofile.model.js";
import { UserModel } from "../modules/user/models/user.model.js";
import { adminMiddleware } from "../middlewares/authmiddleware/admin.middleware.js";

function makePopulateChain(result: any) {
    const chain: any = {
        sort: () => chain,
        skip: () => chain,
        limit: () => chain,
        populate: () => chain,
        select: () => chain,
        lean: async () => result,
        then: (resolve: any, reject: any) =>
            Promise.resolve(result).then(resolve, reject),
    };
    return chain;
}

test("Admin Rider-View Orders & Pending/Successful Bucketing", async (t) => {
    const origVendorOrderFind = OrderVendorModel.find;
    const origVendorOrderCount = OrderVendorModel.countDocuments;
    const origVendorOrderAggregate = OrderVendorModel.aggregate;
    const origVendorOrderFindById = OrderVendorModel.findById;
    const origVendorOrderFindByIdAndUpdate = OrderVendorModel.findByIdAndUpdate;
    const origVendorProfileFind = VendorProfileModel.find;
    const origDriverFindById = DriverProfileModel.findById;
    const origUserFind = UserModel.find;
    const origUserFindById = UserModel.findById;

    t.after(() => {
        (OrderVendorModel as any).find = origVendorOrderFind;
        (OrderVendorModel as any).countDocuments = origVendorOrderCount;
        (OrderVendorModel as any).aggregate = origVendorOrderAggregate;
        (OrderVendorModel as any).findById = origVendorOrderFindById;
        (OrderVendorModel as any).findByIdAndUpdate = origVendorOrderFindByIdAndUpdate;
        (VendorProfileModel as any).find = origVendorProfileFind;
        (DriverProfileModel as any).findById = origDriverFindById;
        (UserModel as any).find = origUserFind;
        (UserModel as any).findById = origUserFindById;
    });

    await t.test("1. Bucket & tab normalization handles completed/successful aliases cleanly", () => {
        assert.equal(normalizeAdminOrderBucket(undefined), "all");
        assert.equal(normalizeAdminOrderBucket(""), "all");
        assert.equal(normalizeAdminOrderBucket("all"), "all");
        assert.equal(normalizeAdminOrderBucket("pending"), "pending");
        assert.equal(normalizeAdminOrderBucket("completed"), "successful");
        assert.equal(normalizeAdminOrderBucket("successful"), "successful");
        assert.equal(normalizeAdminOrderBucket("delivered"), "successful");
        assert.throws(() => normalizeAdminOrderBucket("unknown"), /Invalid bucket/);

        assert.equal(normalizeAdminRiderTab(undefined), "all");
        assert.equal(normalizeAdminRiderTab("available"), "available");
        assert.equal(normalizeAdminRiderTab("active"), "active");
        assert.equal(normalizeAdminRiderTab("completed"), "completed");
        assert.throws(() => normalizeAdminRiderTab("bogus"), /Invalid riderTab/);
    });

    await t.test("2. Any non-completed order stays in pending while completed/delivered orders go to successful", () => {
        const nonCompletedCases = [
            { status: "placed", deliveryStatus: "not_assigned" },
            { status: "seller_accepted", deliveryStatus: "assigned" },
            { status: "picking_products", deliveryStatus: "proceeding_to_store" },
            { status: "packing_order", deliveryStatus: "waiting_for_packing" },
            { status: "ready_for_pickup", deliveryStatus: "pickup_verification_pending" },
            { status: "shipped", deliveryStatus: "out_for_delivery" },
            { status: "shipped", deliveryStatus: "failed" },
            { status: "cancelled", deliveryStatus: "not_assigned" },
            { status: "returned", deliveryStatus: "returned" },
        ];

        for (const c of nonCompletedCases) {
            assert.equal(isRiderOrderCompleted(c), false, `Expected non-completed for ${JSON.stringify(c)}`);
            assert.equal(classifyRiderOrderBucket(c), "pending");
        }

        assert.equal(isRiderOrderCompleted({ status: "delivered", deliveryStatus: "delivered" }), true);
        assert.equal(classifyRiderOrderBucket({ status: "delivered", deliveryStatus: "delivered" }), "successful");
        assert.equal(classifyRiderOrderBucket({ status: "shipped", deliveryStatus: "delivered" }), "successful");

        const pendingCond = buildRiderBucketCondition("pending", false);
        assert.deepEqual(pendingCond, {
            $and: [
                { status: { $ne: "delivered" } },
                { deliveryStatus: { $ne: "delivered" } },
            ],
        });

        const pendingNoCancelledCond = buildRiderBucketCondition("pending", true);
        assert.equal(Array.isArray(pendingNoCancelledCond?.$and), true);
        assert.equal(pendingNoCancelledCond?.$and.length, 4);

        const successCond = buildRiderBucketCondition("successful");
        assert.deepEqual(successCond, {
            $or: [{ status: "delivered" }, { deliveryStatus: "delivered" }],
        });
    });

    await t.test("3. buildFilters parses query parameters and rejects invalid inputs", () => {
        const service = new AdminRiderOrdersService();
        const validDriverId = new Types.ObjectId().toString();

        const filters = service.buildFilters({
            page: "2",
            limit: "25",
            bucket: "completed",
            riderTab: "active",
            driverId: validDriverId,
            hasDriver: "true",
            status: "shipped,delivered",
            deliveryStatus: "out_for_delivery",
            sortBy: "totalAmount",
            sortOrder: "asc",
        });

        assert.equal(filters.page, 2);
        assert.equal(filters.limit, 25);
        assert.equal(filters.bucket, "successful");
        assert.equal(filters.riderTab, "active");
        assert.equal(filters.driverId, validDriverId);
        assert.equal(filters.hasDriver, true);
        assert.equal(filters.status, "shipped,delivered");
        assert.equal(filters.deliveryStatus, "out_for_delivery");
        assert.equal(filters.sortBy, "totalAmount");
        assert.equal(filters.sortOrder, "asc");

        assert.throws(() => service.buildFilters({ driverId: "not-an-id" }), /Invalid driverId/);
        assert.throws(() => service.buildFilters({ status: "bad_status" }), /Invalid status/);
        assert.throws(
            () => service.buildFilters({ fromDate: "2026-12-10", toDate: "2026-12-01" }),
            /fromDate cannot be after toDate/
        );
    });

    await t.test("4. getRiderOrders returns rider-enriched orders preserving own statuses inside pending bucket", async () => {
        const vendorUserId = new Types.ObjectId();
        const productId = new Types.ObjectId();
        const variantId = new Types.ObjectId();
        const driverProfileId = new Types.ObjectId();

        let capturedQuery: any = null;

        const mockOrders = [
            {
                _id: new Types.ObjectId(),
                orderNumber: "ORD-1001",
                vendorOrderNumber: "ORD-1001-V1",
                vendorType: "system",
                vendor: { _id: vendorUserId, firstName: "Ramesh", lastName: "Store" },
                user: { _id: new Types.ObjectId(), firstName: "Asha", mobileNumber: "9876543210" },
                driver: null,
                status: "ready_for_pickup",
                sellerStatus: "ready_for_pickup",
                deliveryStatus: "not_assigned",
                paymentStatus: "success",
                paymentMode: "online",
                totalAmount: 450,
                parentOrder: { _id: new Types.ObjectId(), orderNumber: "ORD-1001", status: "ready_for_pickup" },
                items: [
                    {
                        product: {
                            _id: productId,
                            name: "Organic Milk",
                            variants: [{ _id: variantId, label: "1L", price: 90 }],
                        },
                        variant: variantId,
                        quantity: 5,
                        name: "Organic Milk",
                        price: 90,
                        total: 450,
                    },
                ],
            },
            {
                _id: new Types.ObjectId(),
                orderNumber: "ORD-1002",
                vendorOrderNumber: "ORD-1002-V1",
                vendorType: "system",
                vendor: { _id: vendorUserId, firstName: "Ramesh", lastName: "Store" },
                user: { _id: new Types.ObjectId(), firstName: "Vikram", mobileNumber: "9123456789" },
                driver: { _id: driverProfileId, vehicleType: "bike", vehicleNumber: "GJ01AA1111" },
                status: "shipped",
                sellerStatus: "handed_to_rider",
                deliveryStatus: "out_for_delivery",
                paymentStatus: "pending",
                paymentMode: "cod",
                totalAmount: 320,
                parentOrder: { _id: new Types.ObjectId(), orderNumber: "ORD-1002", status: "shipped" },
                items: [
                    {
                        product: productId,
                        variant: null,
                        quantity: 2,
                        name: "Bread",
                        price: 160,
                        total: 320,
                    },
                ],
            },
        ];

        (OrderVendorModel as any).find = (q: any) => {
            capturedQuery = q;
            return makePopulateChain(mockOrders);
        };
        (OrderVendorModel as any).countDocuments = async () => 2;
        (OrderVendorModel as any).aggregate = async () => [{ totalOrderValue: 770 }];
        (VendorProfileModel as any).find = () => ({
            select: () => ({
                lean: async () => [
                    {
                        user: vendorUserId,
                        storeName: "Ramesh Fresh Mart",
                        storeLogo: "https://cdn.example.com/logo.png",
                    },
                ],
            }),
        });

        const service = new AdminRiderOrdersService();
        const result = await service.getRiderOrders({ bucket: "pending", page: "1", limit: "20" });

        assert.ok(capturedQuery.$and, "Expected combined query conditions");
        assert.equal(result.orders.length, 2);

        const first = result.orders[0];
        assert.equal(first.status, "ready_for_pickup");
        assert.equal(first.deliveryStatus, "not_assigned");
        assert.equal(first.orderBucket, "pending");
        assert.equal(first.isCompleted, false);
        assert.equal(first.isAvailableForRider, true);
        assert.equal(first.hasDriver, false);
        assert.equal(first.totalItems, 5);
        assert.equal(first.vendorProfile?.storeName, "Ramesh Fresh Mart");
        assert.equal(first.items[0]?.variantDetails?.label, "1L");
        assert.deepEqual(first.ownStatus, {
            status: "ready_for_pickup",
            sellerStatus: "ready_for_pickup",
            deliveryStatus: "not_assigned",
            paymentStatus: "success",
            parentStatus: "ready_for_pickup",
        });

        const second = result.orders[1];
        assert.equal(second.status, "shipped");
        assert.equal(second.deliveryStatus, "out_for_delivery");
        assert.equal(second.orderBucket, "pending");
        assert.equal(second.isCompleted, false);
        assert.equal(second.hasDriver, true);
        assert.equal(second.isAvailableForRider, false);
        assert.equal(result.summary.totalOrderValue, 770);
    });

    await t.test("5. assignDriverToOrder handles admin assign, unassign, and blocks delivered orders", async () => {
        const service = new AdminRiderOrdersService();
        const vendorOrderId = new Types.ObjectId().toString();
        const driverId = new Types.ObjectId().toString();
        const adminUserId = new Types.ObjectId().toString();

        // Delivered order cannot change rider
        (OrderVendorModel as any).findById = async () => ({
            _id: vendorOrderId,
            status: "delivered",
            deliveryStatus: "delivered",
        });
        await assert.rejects(
            () => service.assignDriverToOrder(vendorOrderId, { driverId }, adminUserId),
            /Cannot modify driver assignment on a delivered order/
        );

        // Assign rider to active unassigned order
        (OrderVendorModel as any).findById = async () => ({
            _id: vendorOrderId,
            status: "packing_order",
            deliveryStatus: "not_assigned",
            driver: null,
        });
        (DriverProfileModel as any).findById = () => ({
            populate: () => ({
                lean: async () => ({
                    _id: driverId,
                    user: { firstName: "Karan", lastName: "Patel" },
                }),
            }),
        });

        let capturedUpdate: any = null;
        (OrderVendorModel as any).findByIdAndUpdate = (_id: string, update: any) => {
            capturedUpdate = update;
            return makePopulateChain({
                _id: vendorOrderId,
                vendorType: "custom",
                status: "packing_order",
                sellerStatus: "packing_order",
                deliveryStatus: update?.$set?.deliveryStatus ?? "assigned",
                driver: update?.$set?.driver === null ? null : { _id: driverId },
                items: [],
            });
        };
        (VendorProfileModel as any).find = () => ({
            select: () => ({ lean: async () => [] }),
        });

        const assigned = await service.assignDriverToOrder(
            vendorOrderId,
            { driverId },
            adminUserId
        );
        assert.equal(capturedUpdate.$set.deliveryStatus, "assigned");
        assert.equal(capturedUpdate.$push.trackingHistory.updatedByRole, "admin");
        assert.equal(assigned?.hasDriver, true);
        assert.equal(assigned?.orderBucket, "pending");

        // Unassign rider
        const unassigned = await service.assignDriverToOrder(
            vendorOrderId,
            { unassign: true, remark: "Rebalancing fleet" },
            adminUserId
        );
        assert.equal(capturedUpdate.$set.driver, null);
        assert.equal(capturedUpdate.$set.deliveryStatus, "not_assigned");
        assert.equal(capturedUpdate.$push.trackingHistory.remark, "Rebalancing fleet");
        assert.equal(unassigned?.hasDriver, false);
    });

    await t.test("6. adminMiddleware rejects non-admin access", async () => {
        (UserModel as any).findById = () => ({
            select: () => ({
                lean: async () => ({ _id: "rider-1", role: "driver", roles: ["driver"] }),
            }),
        });

        let status = 0;
        let payload: any = null;
        await adminMiddleware(
            { user: { id: "rider-1" } } as any,
            {
                status(code: number) {
                    status = code;
                    return this;
                },
                json(body: any) {
                    payload = body;
                    return this;
                },
            } as any,
            () => {}
        );

        assert.equal(status, 403);
        assert.equal(payload.success, false);
    });
});
