import { Types } from "mongoose";
import { OrderVendorModel } from "../../vendororder/models/vendororder.model.js";
import { VendorProfileModel } from "../../vendorprofile/models/vendorprofile.model.js";
import { DriverProfileModel } from "../../driverprofile/models/driverprofile.model.js";
import { UserModel } from "../../user/models/user.model.js";
import type {
    AdminOrderBucket,
    IAdminDriverListFilters,
    IAdminRiderOrderFilters,
    IAdminRiderOrdersSummary,
} from "../interfaces/adminriderorders.interface.js";

const RIDER_AVAILABLE_VENDOR_STATUSES = [
    "placed",
    "seller_accepted",
    "picking_products",
    "packing_order",
    "ready_for_pickup",
];

const RIDER_AVAILABLE_SELLER_STATUSES = [
    "placed",
    "accepted",
    "picking_products",
    "packing_order",
    "ready_for_pickup",
    "pending_acceptance",
];

const NON_ACTIVE_ASSIGNED_DELIVERY_STATUSES = [
    "delivered",
    "returned",
];

export const COMPLETED_MATCH_CONDITION: Record<string, any> = {
    $or: [
        { status: "delivered" },
        { deliveryStatus: "delivered" },
    ],
};

export function isRiderOrderCompleted(order: {
    status?: unknown;
    deliveryStatus?: unknown;
} | null | undefined): boolean {
    if (!order) return false;
    return order.status === "delivered" || order.deliveryStatus === "delivered";
}

export function classifyRiderOrderBucket(order: {
    status?: unknown;
    deliveryStatus?: unknown;
} | null | undefined): "pending" | "successful" {
    return isRiderOrderCompleted(order) ? "successful" : "pending";
}

export function buildRiderBucketCondition(
    bucket: AdminOrderBucket,
    excludeCancelled = false
): Record<string, any> | null {
    if (bucket === "successful") {
        return COMPLETED_MATCH_CONDITION;
    }

    if (bucket === "pending") {
        const conditions: Record<string, any>[] = [
            { status: { $ne: "delivered" } },
            { deliveryStatus: { $ne: "delivered" } },
        ];

        if (excludeCancelled) {
            conditions.push({
                status: { $nin: ["delivered", "cancelled", "returned"] },
            });
            conditions.push({
                deliveryStatus: { $nin: ["delivered", "returned"] },
            });
        }

        return { $and: conditions };
    }

    return null;
}

export class AdminRiderOrdersRepository {
    private getId(value: any): string {
        if (!value) return "";
        if (typeof value === "string") return value;
        return String(value?._id || value?.id || value || "");
    }

    private splitValues(value?: string): string[] {
        if (!value) return [];
        return value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
    }

    private toPlain(order: any): any {
        if (!order) return order;
        if (typeof order?.toObject === "function") {
            return order.toObject({ virtuals: false });
        }
        return order;
    }

    private attachVariantDetailsToItems(items: any[] = []): any[] {
        return items.map((item: any) => {
            const product = item?.product;
            const variantId = this.getId(item?.variant);

            if (!variantId || !product || typeof product === "string") {
                return {
                    ...item,
                    variantDetails: null,
                };
            }

            const variants = Array.isArray(product?.variants) ? product.variants : [];
            const matchedVariant = variants.find(
                (variant: any) => this.getId(variant?._id) === variantId
            );

            return {
                ...item,
                variantDetails: matchedVariant || null,
            };
        });
    }

    private isOrderAvailableForRider(order: any): boolean {
        const hasDriver = Boolean(this.getId(order?.driver));
        if (hasDriver) return false;

        const deliveryStatus = order?.deliveryStatus;
        const deliveryUnassigned =
            !deliveryStatus || deliveryStatus === "not_assigned";

        return (
            deliveryUnassigned &&
            RIDER_AVAILABLE_VENDOR_STATUSES.includes(order?.status) &&
            RIDER_AVAILABLE_SELLER_STATUSES.includes(order?.sellerStatus) &&
            (order?.paymentStatus === "success" || order?.paymentMode === "cod")
        );
    }

    private enrichOrder(
        rawOrder: any,
        vendorProfileMap: Map<string, any>
    ): Record<string, any> {
        const plainOrder = this.toPlain(rawOrder);
        const plainItems = Array.isArray(plainOrder?.items) ? plainOrder.items : [];
        const itemsWithVariants = this.attachVariantDetailsToItems(plainItems);
        const totalItems = plainItems.reduce(
            (sum: number, item: any) => sum + Number(item?.quantity || 0),
            0
        );

        const vendorId = this.getId(plainOrder?.vendor);
        const vendorProfile =
            plainOrder?.vendorType === "custom" || !vendorId
                ? null
                : vendorProfileMap.get(vendorId) || null;

        const completed = isRiderOrderCompleted(plainOrder);
        const hasDriver = Boolean(this.getId(plainOrder?.driver));

        return {
            ...plainOrder,
            items: itemsWithVariants,
            totalItems,
            vendorProfile,
            isCompleted: completed,
            orderBucket: completed ? "successful" : "pending",
            hasDriver,
            isAvailableForRider: this.isOrderAvailableForRider(plainOrder),
            ownStatus: {
                status: plainOrder?.status || null,
                sellerStatus: plainOrder?.sellerStatus || null,
                deliveryStatus: plainOrder?.deliveryStatus || null,
                paymentStatus: plainOrder?.paymentStatus || null,
                parentStatus: plainOrder?.parentOrder?.status || null,
            },
        };
    }

    private async loadVendorProfilesMap(orders: any[]): Promise<Map<string, any>> {
        const vendorIds = Array.from(
            new Set(
                orders
                    .filter((order) => order?.vendorType !== "custom")
                    .map((order) => this.getId(order?.vendor))
                    .filter((id) => Types.ObjectId.isValid(id))
            )
        );

        const map = new Map<string, any>();
        if (vendorIds.length === 0) return map;

        const profiles = await VendorProfileModel.find({
            user: { $in: vendorIds.map((id) => new Types.ObjectId(id)) },
        })
            .select(
                "user storeName storeLogo storeLocationAddress workingHours workingDays isVerified isOnHoliday holidayMessage profileStatus"
            )
            .lean();

        for (const profile of profiles) {
            const key = this.getId((profile as any).user);
            if (key) {
                map.set(key, profile);
            }
        }

        return map;
    }

    private withPopulate(query: any) {
        return query
            .populate(
                "parentOrder",
                "orderNumber status paymentStatus paymentMode totalAmount shippingAddress createdAt"
            )
            .populate("user", "firstName lastName mobileNumber email")
            .populate("vendor", "firstName lastName mobileNumber email")
            .populate({
                path: "driver",
                populate: {
                    path: "user",
                    select: "firstName lastName mobileNumber email",
                },
            })
            .populate({
                path: "items.product",
                select: [
                    "name",
                    "slug",
                    "images",
                    "productCategory",
                    "category",
                    "vendorId",
                    "variants",
                ].join(" "),
                populate: {
                    path: "variants.unit",
                    select: "name symbol code",
                },
            })
            .populate("paymentMethod")
            .populate("paymentTransaction");
    }

    private getAvailablePoolCondition(): Record<string, any> {
        return {
            $and: [
                {
                    $or: [{ driver: { $exists: false } }, { driver: null }],
                },
                {
                    $or: [
                        { deliveryStatus: "not_assigned" },
                        { deliveryStatus: { $exists: false } },
                        { deliveryStatus: null },
                    ],
                },
                {
                    $or: [
                        { paymentStatus: "success" },
                        { paymentMode: "cod" },
                    ],
                },
                {
                    status: { $in: RIDER_AVAILABLE_VENDOR_STATUSES },
                },
                {
                    sellerStatus: { $in: RIDER_AVAILABLE_SELLER_STATUSES },
                },
            ],
        };
    }

    private async buildBaseQuery(
        filters: IAdminRiderOrderFilters
    ): Promise<Record<string, any>> {
        const andConditions: Record<string, any>[] = [];

        if (!filters.includeInactive) {
            andConditions.push({ isActive: true });
        }

        if (filters.status) {
            andConditions.push({
                status: { $in: this.splitValues(filters.status) },
            });
        }

        if (filters.sellerStatus) {
            andConditions.push({
                sellerStatus: { $in: this.splitValues(filters.sellerStatus) },
            });
        }

        if (filters.deliveryStatus) {
            andConditions.push({
                deliveryStatus: { $in: this.splitValues(filters.deliveryStatus) },
            });
        }

        if (filters.paymentStatus) {
            andConditions.push({
                paymentStatus: { $in: this.splitValues(filters.paymentStatus) },
            });
        }

        if (filters.paymentMode) {
            andConditions.push({
                paymentMode: { $in: this.splitValues(filters.paymentMode) },
            });
        }

        if (filters.vendorType) {
            andConditions.push({
                vendorType: { $in: this.splitValues(filters.vendorType) },
            });
        }

        if (filters.driverId) {
            andConditions.push({
                driver: new Types.ObjectId(filters.driverId),
            });
        }

        if (filters.vendorId) {
            andConditions.push({
                vendor: new Types.ObjectId(filters.vendorId),
            });
        }

        if (filters.userId) {
            andConditions.push({
                user: new Types.ObjectId(filters.userId),
            });
        }

        if (filters.hasDriver === true) {
            andConditions.push({
                driver: { $exists: true, $ne: null },
            });
        } else if (filters.hasDriver === false) {
            andConditions.push({
                $or: [{ driver: { $exists: false } }, { driver: null }],
            });
        }

        if (filters.fromDate || filters.toDate) {
            const createdAt: Record<string, Date> = {};
            if (filters.fromDate) createdAt.$gte = filters.fromDate;
            if (filters.toDate) createdAt.$lte = filters.toDate;
            andConditions.push({ createdAt });
        }

        const search = filters.search?.trim();
        if (search) {
            const regex = new RegExp(
                search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            const [matchingUsers, matchingVendors] = await Promise.all([
                UserModel.find({
                    $or: [
                        { firstName: regex },
                        { lastName: regex },
                        { mobileNumber: regex },
                        { email: regex },
                    ],
                })
                    .select("_id")
                    .limit(100)
                    .lean(),
                VendorProfileModel.find({
                    storeName: regex,
                })
                    .select("user")
                    .limit(100)
                    .lean(),
            ]);

            const userIds = matchingUsers.map((u: any) => u._id);
            const vendorUserIds = matchingVendors
                .map((v: any) => v.user)
                .filter(Boolean);

            const searchOr: Record<string, any>[] = [
                { orderNumber: regex },
                { vendorOrderNumber: regex },
                { "shippingAddress.name": regex },
                { "shippingAddress.phone": regex },
                { "shippingAddress.city": regex },
                { "shippingAddress.area": regex },
                { "customVendor.name": regex },
                { "customVendor.phone": regex },
            ];

            if (userIds.length > 0) {
                searchOr.push({ user: { $in: userIds } });
            }

            if (vendorUserIds.length > 0) {
                searchOr.push({ vendor: { $in: vendorUserIds } });
            }

            andConditions.push({ $or: searchOr });
        }

        if (andConditions.length === 0) return {};
        if (andConditions.length === 1) return andConditions[0]!;
        return { $and: andConditions };
    }

    private combineConditions(
        ...conditions: (Record<string, any> | null | undefined)[]
    ): Record<string, any> {
        const valid = conditions.filter(
            (c): c is Record<string, any> =>
                Boolean(c) && Object.keys(c!).length > 0
        );
        if (valid.length === 0) return {};
        if (valid.length === 1) return valid[0]!;
        return { $and: valid };
    }

    private buildTabCondition(
        riderTab: IAdminRiderOrderFilters["riderTab"]
    ): Record<string, any> | null {
        if (riderTab === "available") {
            return this.getAvailablePoolCondition();
        }
        if (riderTab === "active") {
            return {
                $and: [
                    { driver: { $exists: true, $ne: null } },
                    { status: { $nin: ["delivered", "cancelled", "returned"] } },
                    { deliveryStatus: { $nin: NON_ACTIVE_ASSIGNED_DELIVERY_STATUSES } },
                ],
            };
        }
        if (riderTab === "completed") {
            return COMPLETED_MATCH_CONDITION;
        }
        return null;
    }

    private async buildSummary(
        baseQuery: Record<string, any>
    ): Promise<IAdminRiderOrdersSummary> {
        const pendingCond = buildRiderBucketCondition("pending", false);
        const completedCond = COMPLETED_MATCH_CONDITION;
        const availableCond = this.getAvailablePoolCondition();
        const activeAssignedCond = {
            $and: [
                { driver: { $exists: true, $ne: null } },
                { status: { $nin: ["delivered", "cancelled", "returned"] } },
                { deliveryStatus: { $nin: NON_ACTIVE_ASSIGNED_DELIVERY_STATUSES } },
            ],
        };
        const unassignedCond = {
            $or: [{ driver: { $exists: false } }, { driver: null }],
        };

        const [
            totalOrders,
            pendingOrders,
            successfulOrders,
            availableOrders,
            assignedActiveOrders,
            unassignedOrders,
            cancelledOrders,
            returnedOrders,
            failedOrders,
            valueAgg,
        ] = await Promise.all([
            OrderVendorModel.countDocuments(baseQuery),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, pendingCond)
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, completedCond)
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, availableCond)
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, activeAssignedCond)
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, unassignedCond)
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, { status: "cancelled" })
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, {
                    $or: [{ status: "returned" }, { deliveryStatus: "returned" }],
                })
            ),
            OrderVendorModel.countDocuments(
                this.combineConditions(baseQuery, { deliveryStatus: "failed" })
            ),
            OrderVendorModel.aggregate([
                { $match: baseQuery },
                {
                    $group: {
                        _id: null,
                        totalOrderValue: { $sum: { $ifNull: ["$totalAmount", 0] } },
                    },
                },
            ]),
        ]);

        return {
            totalOrders,
            pendingOrders,
            successfulOrders,
            availableOrders,
            assignedActiveOrders,
            unassignedOrders,
            deliveredOrders: successfulOrders,
            cancelledOrders,
            returnedOrders,
            failedOrders,
            totalOrderValue: Number(valueAgg?.[0]?.totalOrderValue || 0),
        };
    }

    async findAll(filters: IAdminRiderOrderFilters) {
        const baseQuery = await this.buildBaseQuery(filters);
        const bucketCondition = buildRiderBucketCondition(
            filters.bucket,
            filters.excludeCancelled
        );
        const tabCondition = this.buildTabCondition(filters.riderTab);

        const finalQuery = this.combineConditions(
            baseQuery,
            bucketCondition,
            tabCondition
        );

        const skip = (filters.page - 1) * filters.limit;
        const sortDirection = filters.sortOrder === "asc" ? 1 : -1;
        const sort: Record<string, 1 | -1> = {
            [filters.sortBy]: sortDirection,
            _id: sortDirection,
        };

        const [rawOrders, total, summary] = await Promise.all([
            this.withPopulate(
                OrderVendorModel.find(finalQuery)
                    .sort(sort)
                    .skip(skip)
                    .limit(filters.limit)
            ),
            OrderVendorModel.countDocuments(finalQuery),
            this.buildSummary(baseQuery),
        ]);

        const vendorProfileMap = await this.loadVendorProfilesMap(rawOrders);
        const orders = rawOrders.map((order: any) =>
            this.enrichOrder(order, vendorProfileMap)
        );

        return {
            orders,
            total,
            summary,
        };
    }

    async findById(vendorOrderId: string) {
        if (!Types.ObjectId.isValid(vendorOrderId)) {
            return null;
        }

        const rawOrder: any = await this.withPopulate(
            OrderVendorModel.findById(vendorOrderId).select(
                "+pickupVerification.pickupOtp +pickupVerification.pickupQrCode +customerVerification.deliveryOtp"
            )
        );

        if (!rawOrder) return null;

        const vendorProfileMap = await this.loadVendorProfilesMap([rawOrder]);
        const enriched = this.enrichOrder(rawOrder, vendorProfileMap);

        const parentOrderId = this.getId(enriched.parentOrder);
        let siblingVendorOrders: any[] = [];

        if (parentOrderId && Types.ObjectId.isValid(parentOrderId)) {
            siblingVendorOrders = await OrderVendorModel.find({
                parentOrder: new Types.ObjectId(parentOrderId),
                _id: { $ne: new Types.ObjectId(vendorOrderId) },
            })
                .select(
                    "vendorOrderNumber vendor vendorType customVendor driver status sellerStatus deliveryStatus totalAmount isActive createdAt"
                )
                .populate("vendor", "firstName lastName mobileNumber")
                .populate({
                    path: "driver",
                    select: "user vehicleType vehicleNumber",
                    populate: {
                        path: "user",
                        select: "firstName lastName mobileNumber",
                    },
                })
                .lean();
        }

        return {
            ...enriched,
            siblingVendorOrders,
        };
    }

    async findVendorOrderDoc(vendorOrderId: string) {
        if (!Types.ObjectId.isValid(vendorOrderId)) {
            return null;
        }
        return OrderVendorModel.findById(vendorOrderId);
    }

    async findDriverById(driverId: string) {
        if (!Types.ObjectId.isValid(driverId)) {
            return null;
        }
        return DriverProfileModel.findById(driverId)
            .populate("user", "firstName lastName mobileNumber email")
            .lean();
    }

    async applyDriverAssignment(
        vendorOrderId: string,
        updateData: Record<string, any>
    ) {
        const updated: any = await this.withPopulate(
            OrderVendorModel.findByIdAndUpdate(vendorOrderId, updateData, {
                new: true,
                runValidators: true,
            })
        );

        if (!updated) return null;

        const vendorProfileMap = await this.loadVendorProfilesMap([updated]);
        return this.enrichOrder(updated, vendorProfileMap);
    }

    async findDrivers(filters: IAdminDriverListFilters) {
        const query: Record<string, any> = {};

        if (filters.isOnline !== undefined) {
            query.isOnline = filters.isOnline;
        }

        if (filters.profileStatus) {
            query.profileStatus = filters.profileStatus;
        }

        if (filters.isVerified !== undefined) {
            query.isVerified = filters.isVerified;
        }

        const search = filters.search?.trim();
        if (search) {
            const regex = new RegExp(
                search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            const matchedUsers = await UserModel.find({
                $or: [
                    { firstName: regex },
                    { lastName: regex },
                    { mobileNumber: regex },
                    { email: regex },
                ],
            })
                .select("_id")
                .limit(100)
                .lean();

            const userIds = matchedUsers.map((u: any) => u._id);

            query.$or = [
                { vehicleNumber: regex },
                { drivingLicenseNumber: regex },
                { vehicleModel: regex },
                { vehicleBrand: regex },
                ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
            ];
        }

        const skip = (filters.page - 1) * filters.limit;

        const [drivers, total] = await Promise.all([
            DriverProfileModel.find(query)
                .populate("user", "firstName lastName mobileNumber email status")
                .sort({ isOnline: -1, createdAt: -1 })
                .skip(skip)
                .limit(filters.limit)
                .lean(),
            DriverProfileModel.countDocuments(query),
        ]);

        return {
            drivers,
            total,
        };
    }
}
