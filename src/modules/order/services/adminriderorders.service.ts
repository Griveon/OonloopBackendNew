import { Types } from "mongoose";
import {
    AdminRiderOrdersRepository,
} from "../repository/adminriderorders.repository.js";
import type {
    AdminOrderBucket,
    AdminOrderSortOrder,
    AdminRiderOrderSortBy,
    AdminRiderTab,
    IAdminAssignDriverInput,
    IAdminDriverListFilters,
    IAdminRiderOrderFilters,
    IAdminRiderOrdersResult,
} from "../interfaces/adminriderorders.interface.js";

const VALID_VENDOR_ORDER_STATUSES = [
    "pending",
    "placed",
    "seller_accepted",
    "picking_products",
    "packing_order",
    "ready_for_pickup",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
];

const VALID_SELLER_STATUSES = [
    "pending_acceptance",
    "accepted",
    "picking_products",
    "packing_order",
    "ready_for_pickup",
    "handed_to_rider",
    "cancelled",
];

const VALID_DELIVERY_STATUSES = [
    "not_assigned",
    "assigned",
    "delivery_accepted",
    "proceeding_to_store",
    "reached_store",
    "waiting_for_packing",
    "pickup_verification_pending",
    "pickup_verified",
    "picked_up",
    "out_for_delivery",
    "reached_customer",
    "customer_verification_pending",
    "delivered",
    "failed",
    "returned",
];

const VALID_PAYMENT_STATUSES = ["pending", "success", "failed", "refunded"];
const VALID_PAYMENT_MODES = ["cod", "online"];
const VALID_VENDOR_TYPES = ["system", "custom"];

export function normalizeAdminOrderBucket(value?: unknown): AdminOrderBucket {
    if (typeof value !== "string") return "all";
    const normalized = value.trim().toLowerCase();
    if (normalized === "" || normalized === "all") return "all";
    if (normalized === "pending" || normalized === "open" || normalized === "active") {
        return "pending";
    }
    if (
        normalized === "completed" ||
        normalized === "successful" ||
        normalized === "success" ||
        normalized === "delivered"
    ) {
        return "successful";
    }
    throw new Error(
        `Invalid bucket "${value}". Allowed values: all, pending, completed, successful`
    );
}

export function normalizeAdminRiderTab(value?: unknown): AdminRiderTab {
    if (typeof value !== "string") return "all";
    const normalized = value.trim().toLowerCase();
    if (normalized === "" || normalized === "all") return "all";
    if (normalized === "available" || normalized === "unassigned") return "available";
    if (normalized === "active" || normalized === "ongoing" || normalized === "assigned") {
        return "active";
    }
    if (normalized === "completed" || normalized === "successful" || normalized === "history") {
        return "completed";
    }
    throw new Error(
        `Invalid riderTab "${value}". Allowed values: all, available, active, completed`
    );
}

export class AdminRiderOrdersService {
    private repo = new AdminRiderOrdersRepository();

    async getRiderOrders(
        query: Record<string, unknown>
    ): Promise<IAdminRiderOrdersResult> {
        const filters = this.buildFilters(query);
        const result = await this.repo.findAll(filters);
        const totalPages =
            result.total > 0 ? Math.ceil(result.total / filters.limit) : 0;

        return {
            orders: result.orders,
            pagination: {
                page: filters.page,
                limit: filters.limit,
                total: result.total,
                totalPages,
                hasNextPage: filters.page < totalPages,
                hasPreviousPage: filters.page > 1,
            },
            summary: result.summary,
        };
    }

    async getRiderOrderById(vendorOrderId: string) {
        if (!vendorOrderId || !Types.ObjectId.isValid(vendorOrderId)) {
            throw new Error("Invalid vendorOrderId");
        }

        const order = await this.repo.findById(vendorOrderId);
        if (!order) {
            throw new Error("Order not found");
        }

        return order;
    }

    async assignDriverToOrder(
        vendorOrderId: string,
        input: IAdminAssignDriverInput,
        adminUserId?: string
    ) {
        if (!vendorOrderId || !Types.ObjectId.isValid(vendorOrderId)) {
            throw new Error("Invalid vendorOrderId");
        }

        const existing: any = await this.repo.findVendorOrderDoc(vendorOrderId);
        if (!existing) {
            throw new Error("Vendor order not found");
        }

        if (existing.status === "delivered" || existing.deliveryStatus === "delivered") {
            throw new Error("Cannot modify driver assignment on a delivered order");
        }

        if (existing.status === "cancelled") {
            throw new Error("Cannot modify driver assignment on a cancelled order");
        }

        const remark = this.optionalString(input?.remark);
        const now = new Date();
        const shouldUnassign = Boolean(input?.unassign) || input?.driverId === null;

        if (shouldUnassign) {
            const updateData: Record<string, any> = {
                $set: {
                    driver: null,
                    deliveryStatus: "not_assigned",
                    isLiveTrackingEnabled: false,
                },
                $push: {
                    trackingHistory: {
                        title: "Driver unassigned by admin",
                        status: "not_assigned",
                        remark: remark || "Admin unassigned the rider from this order.",
                        ...(adminUserId ? { updatedBy: adminUserId } : {}),
                        updatedByRole: "admin",
                        updatedAt: now,
                    },
                },
            };

            return this.repo.applyDriverAssignment(vendorOrderId, updateData);
        }

        const driverId = this.optionalString(input?.driverId);
        if (!driverId || !Types.ObjectId.isValid(driverId)) {
            throw new Error("Valid driverId is required");
        }

        const driver: any = await this.repo.findDriverById(driverId);
        if (!driver) {
            throw new Error("Driver profile not found");
        }

        const nextDeliveryStatus =
            input?.resetDeliveryStatus ||
            !existing.deliveryStatus ||
            existing.deliveryStatus === "not_assigned" ||
            existing.deliveryStatus === "failed"
                ? "assigned"
                : existing.deliveryStatus;

        const driverName = [
            driver?.user?.firstName || "",
            driver?.user?.lastName || "",
        ]
            .join(" ")
            .trim();

        const isReassignment =
            Boolean(existing.driver) &&
            String(existing.driver) !== String(driverId);

        const updateData: Record<string, any> = {
            $set: {
                driver: new Types.ObjectId(driverId),
                deliveryStatus: nextDeliveryStatus,
                driverAssignedAt: now,
                isLiveTrackingEnabled: true,
            },
            $push: {
                trackingHistory: {
                    title: isReassignment
                        ? "Driver reassigned by admin"
                        : "Driver assigned by admin",
                    status: nextDeliveryStatus,
                    remark:
                        remark ||
                        `Admin ${isReassignment ? "reassigned" : "assigned"} rider${driverName ? ` (${driverName})` : ""}.`,
                    ...(adminUserId ? { updatedBy: adminUserId } : {}),
                    updatedByRole: "admin",
                    updatedAt: now,
                },
            },
        };

        return this.repo.applyDriverAssignment(vendorOrderId, updateData);
    }

    async getDrivers(query: Record<string, unknown>) {
        const page = this.parsePositiveInt(query.page, 1);
        const limit = Math.min(this.parsePositiveInt(query.limit, 20), 100);
        const search = this.optionalString(query.search);
        const isOnline = this.parseBoolean(query.isOnline, "isOnline");
        const isVerified = this.parseBoolean(query.isVerified, "isVerified");
        const profileStatus = this.validateCommaSeparated(
            query.profileStatus,
            ["pending", "approved", "rejected", "suspended"],
            "profileStatus"
        );

        const filters: IAdminDriverListFilters = {
            page,
            limit,
            ...(search ? { search } : {}),
            ...(isOnline !== undefined ? { isOnline } : {}),
            ...(isVerified !== undefined ? { isVerified } : {}),
            ...(profileStatus ? { profileStatus } : {}),
        };

        const result = await this.repo.findDrivers(filters);
        const totalPages =
            result.total > 0 ? Math.ceil(result.total / limit) : 0;

        return {
            drivers: result.drivers,
            pagination: {
                page,
                limit,
                total: result.total,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        };
    }

    buildFilters(query: Record<string, unknown>): IAdminRiderOrderFilters {
        const page = this.parsePositiveInt(query.page, 1);
        const limit = Math.min(this.parsePositiveInt(query.limit, 20), 100);

        const bucket = normalizeAdminOrderBucket(
            query.bucket ?? query.orderBucket ?? query.statusGroup
        );
        const riderTab = normalizeAdminRiderTab(query.riderTab);

        const excludeCancelled =
            this.parseBoolean(query.excludeCancelled, "excludeCancelled") ?? false;
        const includeInactive =
            this.parseBoolean(query.includeInactive, "includeInactive") ?? false;

        const search = this.optionalString(query.search);
        const status = this.validateCommaSeparated(
            query.status,
            VALID_VENDOR_ORDER_STATUSES,
            "status"
        );
        const sellerStatus = this.validateCommaSeparated(
            query.sellerStatus,
            VALID_SELLER_STATUSES,
            "sellerStatus"
        );
        const deliveryStatus = this.validateCommaSeparated(
            query.deliveryStatus,
            VALID_DELIVERY_STATUSES,
            "deliveryStatus"
        );
        const paymentStatus = this.validateCommaSeparated(
            query.paymentStatus,
            VALID_PAYMENT_STATUSES,
            "paymentStatus"
        );
        const paymentMode = this.validateCommaSeparated(
            query.paymentMode,
            VALID_PAYMENT_MODES,
            "paymentMode"
        );
        const vendorType = this.validateCommaSeparated(
            query.vendorType,
            VALID_VENDOR_TYPES,
            "vendorType"
        );

        const driverId = this.validateObjectId(query.driverId, "driverId");
        const vendorId = this.validateObjectId(query.vendorId, "vendorId");
        const userId = this.validateObjectId(query.userId, "userId");
        const hasDriver = this.parseBoolean(query.hasDriver, "hasDriver");

        const fromDate = this.parseDate(query.fromDate, false);
        const toDate = this.parseDate(query.toDate, true);

        if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
            throw new Error("fromDate cannot be after toDate");
        }

        const sortBy = this.parseSortBy(query.sortBy);
        const sortOrder = this.parseSortOrder(query.sortOrder);

        return {
            page,
            limit,
            bucket,
            riderTab,
            excludeCancelled,
            includeInactive,
            sortBy,
            sortOrder,
            ...(search ? { search } : {}),
            ...(status ? { status } : {}),
            ...(sellerStatus ? { sellerStatus } : {}),
            ...(deliveryStatus ? { deliveryStatus } : {}),
            ...(paymentStatus ? { paymentStatus } : {}),
            ...(paymentMode ? { paymentMode } : {}),
            ...(vendorType ? { vendorType } : {}),
            ...(driverId ? { driverId } : {}),
            ...(vendorId ? { vendorId } : {}),
            ...(userId ? { userId } : {}),
            ...(hasDriver !== undefined ? { hasDriver } : {}),
            ...(fromDate ? { fromDate } : {}),
            ...(toDate ? { toDate } : {}),
        };
    }

    private optionalString(value: unknown): string | undefined {
        if (value === undefined || value === null) return undefined;
        const trimmed = String(value).trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }

    private parsePositiveInt(value: unknown, fallback: number): number {
        if (value === undefined || value === null || value === "") {
            return fallback;
        }
        const num = Number(value);
        if (!Number.isInteger(num) || num < 1) {
            return fallback;
        }
        return num;
    }

    private parseBoolean(value: unknown, fieldName: string): boolean | undefined {
        if (value === undefined || value === null || value === "") {
            return undefined;
        }
        if (typeof value === "boolean") return value;
        const normalized = String(value).trim().toLowerCase();
        if (normalized === "true") return true;
        if (normalized === "false") return false;
        throw new Error(`Invalid boolean value for ${fieldName}`);
    }

    private validateObjectId(value: unknown, fieldName: string): string | undefined {
        const str = this.optionalString(value);
        if (!str) return undefined;
        if (!Types.ObjectId.isValid(str)) {
            throw new Error(`Invalid ${fieldName}`);
        }
        return str;
    }

    private validateCommaSeparated(
        value: unknown,
        allowed: string[],
        fieldName: string
    ): string | undefined {
        const str = this.optionalString(value);
        if (!str) return undefined;

        const parts = str
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);

        const invalid = parts.filter((p) => !allowed.includes(p));
        if (invalid.length > 0) {
            throw new Error(`Invalid ${fieldName}: ${invalid.join(", ")}`);
        }

        return parts.join(",");
    }

    private parseDate(value: unknown, isEndOfDay: boolean): Date | undefined {
        const str = this.optionalString(value);
        if (!str) return undefined;

        const parsed = new Date(str);
        if (Number.isNaN(parsed.getTime())) {
            throw new Error(`Invalid date: ${str}`);
        }

        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            if (isEndOfDay) {
                parsed.setUTCHours(23, 59, 59, 999);
            } else {
                parsed.setUTCHours(0, 0, 0, 0);
            }
        }

        return parsed;
    }

    private parseSortBy(value: unknown): AdminRiderOrderSortBy {
        const allowed: AdminRiderOrderSortBy[] = [
            "createdAt",
            "updatedAt",
            "deliveredAt",
            "totalAmount",
        ];
        const str = this.optionalString(value) as AdminRiderOrderSortBy | undefined;
        if (str && allowed.includes(str)) return str;
        return "createdAt";
    }

    private parseSortOrder(value: unknown): AdminOrderSortOrder {
        return this.optionalString(value)?.toLowerCase() === "asc" ? "asc" : "desc";
    }
}
