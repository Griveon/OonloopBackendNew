import ExcelJS from "exceljs";
import { Types } from "mongoose";
import { OrderModel } from "../models/order.model.js";
import { OrderVendorModel } from "../../vendororder/models/vendororder.model.js";
import { VendorProfileModel } from "../../vendorprofile/models/vendorprofile.model.js";
import { UserModel } from "../../user/models/user.model.js";
import {
    buildRiderBucketCondition,
    classifyRiderOrderBucket,
} from "../repository/adminriderorders.repository.js";
import { normalizeAdminOrderBucket } from "./adminriderorders.service.js";
import type {
    IAdminOrderExportFilters,
    IAdminOrderExportResult,
    AdminOrderExportFormat,
    AdminOrderExportView,
} from "../interfaces/adminorderexport.interface.js";

const DEFAULT_TIMEZONE_OFFSET_MINUTES = 330; // Asia/Kolkata (+05:30)
const MAX_EXPORT_ROWS = 10000;

export function getBusinessTimezoneOffsetMinutes(): number {
    const configured = Number(
        process.env.ADMIN_ORDER_TIMEZONE_OFFSET_MINUTES ?? DEFAULT_TIMEZONE_OFFSET_MINUTES
    );
    return Number.isFinite(configured) ? configured : DEFAULT_TIMEZONE_OFFSET_MINUTES;
}

export function getTodayBusinessRange(nowInput: Date = new Date()): {
    fromDate: Date;
    toDate: Date;
} {
    const offsetMs = getBusinessTimezoneOffsetMinutes() * 60 * 1000;
    const shifted = new Date(nowInput.getTime() + offsetMs);

    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth();
    const day = shifted.getUTCDate();

    const fromDate = new Date(
        Date.UTC(year, month, day, 0, 0, 0, 0) - offsetMs
    );
    const toDate = new Date(
        Date.UTC(year, month, day, 23, 59, 59, 999) - offsetMs
    );

    return { fromDate, toDate };
}

export function parseExportDateInput(
    rawValue: unknown,
    isEndOfDay: boolean
): Date {
    const str = String(rawValue ?? "").trim();
    if (!str) {
        throw new Error("Invalid empty date");
    }

    const offsetMs = getBusinessTimezoneOffsetMinutes() * 60 * 1000;

    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split("-").map(Number);
        if (!y || !m || !d) {
            throw new Error(`Invalid date: ${str}`);
        }
        return isEndOfDay
            ? new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - offsetMs)
            : new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - offsetMs);
    }

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
        const [m, d, y] = str.split("/").map(Number);
        if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) {
            throw new Error(`Invalid date: ${str}`);
        }
        return isEndOfDay
            ? new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - offsetMs)
            : new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - offsetMs);
    }

    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) {
        throw new Error(`Invalid date: ${str}`);
    }
    return parsed;
}

export function formatBusinessDateString(date: Date): string {
    const offsetMs = getBusinessTimezoneOffsetMinutes() * 60 * 1000;
    const shifted = new Date(date.getTime() + offsetMs);
    const y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const d = String(shifted.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function formatBusinessDateTimeString(value: unknown): string {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) return "";

    const offsetMs = getBusinessTimezoneOffsetMinutes() * 60 * 1000;
    const shifted = new Date(date.getTime() + offsetMs);
    const y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const d = String(shifted.getUTCDate()).padStart(2, "0");
    const hh = String(shifted.getUTCHours()).padStart(2, "0");
    const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
    const ss = String(shifted.getUTCSeconds()).padStart(2, "0");
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export function escapeCsvCell(value: unknown): string {
    if (value === undefined || value === null) return "";
    const str = String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

export function buildCsvDocument(
    headers: string[],
    rows: unknown[][]
): string {
    const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
    const dataLines = rows.map((row) =>
        row.map((cell) => escapeCsvCell(cell)).join(",")
    );
    // UTF-8 BOM preserves non-ASCII characters when opened in Excel
    return "\uFEFF" + [headerLine, ...dataLines].join("\r\n");
}

export class AdminOrderExportService {
    async exportOrders(
        query: Record<string, unknown>,
        defaultView: AdminOrderExportView = "parent",
        nowInput: Date = new Date()
    ): Promise<IAdminOrderExportResult> {
        const filters = this.buildExportFilters(query, defaultView, nowInput);

        if (filters.view === "rider") {
            return this.exportRiderViewOrders(filters);
        }

        return this.exportParentOrders(filters);
    }

    buildExportFilters(
        query: Record<string, unknown>,
        defaultView: AdminOrderExportView = "parent",
        nowInput: Date = new Date()
    ): IAdminOrderExportFilters {
        const view = this.parseView(query.view, defaultView);
        const format = this.parseFormat(query.format);
        const bucket = normalizeAdminOrderBucket(
            query.bucket ?? query.orderBucket ?? query.statusGroup
        );
        const excludeCancelled =
            this.parseBoolean(query.excludeCancelled, "excludeCancelled") ?? false;
        const includeInactive =
            this.parseBoolean(query.includeInactive, "includeInactive") ?? false;

        const { fromDate, toDate } = this.resolveDateRange(
            query.fromDate,
            query.toDate,
            nowInput
        );

        const status = this.optionalString(query.status);
        const sellerStatus = this.optionalString(query.sellerStatus);
        const deliveryStatus = this.optionalString(query.deliveryStatus);
        const paymentStatus = this.optionalString(query.paymentStatus);
        const paymentMode = this.optionalString(query.paymentMode);
        const orderType = this.optionalString(query.orderType);
        const vendorType = this.optionalString(query.vendorType);
        const driverId = this.validateObjectId(query.driverId, "driverId");
        const vendorId = this.validateObjectId(query.vendorId, "vendorId");
        const userId = this.validateObjectId(query.userId, "userId");
        const hasDriver = this.parseBoolean(query.hasDriver, "hasDriver");
        const search = this.optionalString(query.search);

        return {
            view,
            format,
            bucket,
            excludeCancelled,
            includeInactive,
            fromDate,
            toDate,
            ...(status ? { status } : {}),
            ...(sellerStatus ? { sellerStatus } : {}),
            ...(deliveryStatus ? { deliveryStatus } : {}),
            ...(paymentStatus ? { paymentStatus } : {}),
            ...(paymentMode ? { paymentMode } : {}),
            ...(orderType ? { orderType } : {}),
            ...(vendorType ? { vendorType } : {}),
            ...(driverId ? { driverId } : {}),
            ...(vendorId ? { vendorId } : {}),
            ...(userId ? { userId } : {}),
            ...(hasDriver !== undefined ? { hasDriver } : {}),
            ...(search ? { search } : {}),
        };
    }

    private resolveDateRange(
        rawFrom: unknown,
        rawTo: unknown,
        nowInput: Date
    ): { fromDate: Date; toDate: Date } {
        const hasFrom = this.optionalString(rawFrom) !== undefined;
        const hasTo = this.optionalString(rawTo) !== undefined;

        if (!hasFrom && !hasTo) {
            return getTodayBusinessRange(nowInput);
        }

        const today = getTodayBusinessRange(nowInput);
        const fromDate = hasFrom
            ? parseExportDateInput(rawFrom, false)
            : parseExportDateInput(rawTo, false);
        const toDate = hasTo
            ? parseExportDateInput(rawTo, true)
            : today.toDate.getTime() >= fromDate.getTime()
              ? today.toDate
              : parseExportDateInput(rawFrom, true);

        if (fromDate.getTime() > toDate.getTime()) {
            throw new Error("fromDate cannot be after toDate");
        }

        return { fromDate, toDate };
    }

    private async exportRiderViewOrders(
        filters: IAdminOrderExportFilters
    ): Promise<IAdminOrderExportResult> {
        const andConditions: Record<string, any>[] = [
            {
                createdAt: {
                    $gte: filters.fromDate,
                    $lte: filters.toDate,
                },
            },
        ];

        if (!filters.includeInactive) {
            andConditions.push({ isActive: true });
        }
        if (filters.status) {
            andConditions.push({ status: { $in: this.splitValues(filters.status) } });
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
            andConditions.push({ driver: new Types.ObjectId(filters.driverId) });
        }
        if (filters.vendorId) {
            andConditions.push({ vendor: new Types.ObjectId(filters.vendorId) });
        }
        if (filters.userId) {
            andConditions.push({ user: new Types.ObjectId(filters.userId) });
        }
        if (filters.hasDriver === true) {
            andConditions.push({ driver: { $exists: true, $ne: null } });
        } else if (filters.hasDriver === false) {
            andConditions.push({
                $or: [{ driver: { $exists: false } }, { driver: null }],
            });
        }

        const bucketCond = buildRiderBucketCondition(
            filters.bucket,
            filters.excludeCancelled
        );
        if (bucketCond) {
            andConditions.push(bucketCond);
        }

        if (filters.search) {
            const regex = new RegExp(
                filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );
            andConditions.push({
                $or: [
                    { orderNumber: regex },
                    { vendorOrderNumber: regex },
                    { "shippingAddress.name": regex },
                    { "shippingAddress.phone": regex },
                    { "shippingAddress.city": regex },
                    { "customVendor.name": regex },
                ],
            });
        }

        const query =
            andConditions.length === 1 ? andConditions[0]! : { $and: andConditions };

        const orders: any[] = await OrderVendorModel.find(query)
            .sort({ createdAt: -1 })
            .limit(MAX_EXPORT_ROWS)
            .populate("parentOrder", "orderNumber status paymentStatus paymentMode totalAmount")
            .populate("user", "firstName lastName mobileNumber email")
            .populate("vendor", "firstName lastName mobileNumber email")
            .populate({
                path: "driver",
                populate: {
                    path: "user",
                    select: "firstName lastName mobileNumber email",
                },
            })
            .lean();

        const vendorIds = Array.from(
            new Set(
                orders
                    .filter((o) => o?.vendorType !== "custom")
                    .map((o) => this.getId(o?.vendor))
                    .filter((id) => Types.ObjectId.isValid(id))
            )
        );

        const vendorProfileMap = new Map<string, any>();
        if (vendorIds.length > 0) {
            const profiles = await VendorProfileModel.find({
                user: { $in: vendorIds.map((id) => new Types.ObjectId(id)) },
            })
                .select("user storeName")
                .lean();
            for (const p of profiles) {
                const k = this.getId((p as any).user);
                if (k) vendorProfileMap.set(k, p);
            }
        }

        const mappedRows = orders.map((order) =>
            this.mapRiderOrderRow(order, vendorProfileMap)
        );

        const summary = this.computeExportSummary(mappedRows);

        const headers = [
            "Order Date",
            "Order Number",
            "Vendor Order Number",
            "Bucket",
            "Order Status",
            "Seller Status",
            "Delivery Status",
            "Store / Vendor",
            "Vendor Type",
            "Customer Name",
            "Customer Phone",
            "City",
            "Pincode",
            "Delivery Address",
            "Assigned Rider",
            "Rider Phone",
            "Vehicle Number",
            "Items",
            "Total Qty",
            "Subtotal",
            "Discount",
            "GST",
            "Shipping",
            "Total Amount",
            "Payment Mode",
            "Payment Status",
            "Delivered At",
        ];

        const valuesMatrix = mappedRows.map((r) => [
            r.orderDate,
            r.orderNumber,
            r.vendorOrderNumber,
            r.orderBucket,
            r.status,
            r.sellerStatus,
            r.deliveryStatus,
            r.storeName,
            r.vendorType,
            r.customerName,
            r.customerPhone,
            r.city,
            r.pincode,
            r.deliveryAddress,
            r.riderName,
            r.riderPhone,
            r.vehicleNumber,
            r.itemsSummary,
            r.totalItems,
            r.subtotal,
            r.discount,
            r.gstAmount,
            r.shippingCharge,
            r.totalAmount,
            r.paymentMode,
            r.paymentStatus,
            r.deliveredAt,
        ]);

        return this.formatExportOutput(
            filters,
            "Admin Rider Orders Export",
            "rider-orders",
            headers,
            valuesMatrix,
            mappedRows,
            summary
        );
    }

    private async exportParentOrders(
        filters: IAdminOrderExportFilters
    ): Promise<IAdminOrderExportResult> {
        const andConditions: Record<string, any>[] = [
            {
                createdAt: {
                    $gte: filters.fromDate,
                    $lte: filters.toDate,
                },
            },
        ];

        if (!filters.includeInactive) {
            andConditions.push({ isActive: true });
        }
        if (filters.status) {
            andConditions.push({ status: { $in: this.splitValues(filters.status) } });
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
        if (filters.orderType) {
            andConditions.push({
                orderType: { $in: this.splitValues(filters.orderType) },
            });
        }
        if (filters.userId) {
            andConditions.push({ user: new Types.ObjectId(filters.userId) });
        }
        if (filters.bucket === "successful") {
            andConditions.push({ status: "delivered" });
        } else if (filters.bucket === "pending") {
            const pendingList = filters.excludeCancelled
                ? { $nin: ["delivered", "cancelled", "returned"] }
                : { $ne: "delivered" };
            andConditions.push({ status: pendingList });
        }

        if (filters.vendorId || filters.driverId || filters.deliveryStatus || filters.sellerStatus) {
            const vendorFilter: Record<string, any> = {};
            if (filters.vendorId) vendorFilter.vendor = new Types.ObjectId(filters.vendorId);
            if (filters.driverId) vendorFilter.driver = new Types.ObjectId(filters.driverId);
            if (filters.deliveryStatus) {
                vendorFilter.deliveryStatus = { $in: this.splitValues(filters.deliveryStatus) };
            }
            if (filters.sellerStatus) {
                vendorFilter.sellerStatus = { $in: this.splitValues(filters.sellerStatus) };
            }
            const parentIds = await OrderVendorModel.distinct("parentOrder", vendorFilter);
            andConditions.push({ _id: { $in: parentIds } });
        }

        if (filters.search) {
            const regex = new RegExp(
                filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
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
            const matchedUserIds = matchedUsers.map((u: any) => u._id);

            andConditions.push({
                $or: [
                    { orderNumber: regex },
                    { "shippingAddress.name": regex },
                    { "shippingAddress.phone": regex },
                    { "shippingAddress.city": regex },
                    ...(matchedUserIds.length > 0 ? [{ user: { $in: matchedUserIds } }] : []),
                ],
            });
        }

        const query =
            andConditions.length === 1 ? andConditions[0]! : { $and: andConditions };

        const parentOrders: any[] = await OrderModel.find(query)
            .sort({ createdAt: -1 })
            .limit(MAX_EXPORT_ROWS)
            .populate("user", "firstName lastName mobileNumber email")
            .populate("vendors", "firstName lastName mobileNumber")
            .lean();

        const parentIds = parentOrders.map((o) => o._id);
        const childOrders: any[] = parentIds.length
            ? await OrderVendorModel.find({ parentOrder: { $in: parentIds } })
                  .select("parentOrder vendorOrderNumber status deliveryStatus driver")
                  .populate({
                      path: "driver",
                      select: "vehicleNumber user",
                      populate: { path: "user", select: "firstName lastName" },
                  })
                  .lean()
            : [];

        const childrenByParent = new Map<string, any[]>();
        for (const c of childOrders) {
            const pid = this.getId(c.parentOrder);
            if (!pid) continue;
            const existing = childrenByParent.get(pid) || [];
            existing.push(c);
            childrenByParent.set(pid, existing);
        }

        const mappedRows = parentOrders.map((order) =>
            this.mapParentOrderRow(
                order,
                childrenByParent.get(this.getId(order._id)) || []
            )
        );

        const summary = this.computeExportSummary(mappedRows);

        const headers = [
            "Order Date",
            "Order Number",
            "Order Type",
            "Bucket",
            "Order Status",
            "Customer Name",
            "Customer Phone",
            "Customer Email",
            "City",
            "Pincode",
            "Delivery Address",
            "Vendor Orders",
            "Assigned Riders",
            "Items",
            "Total Qty",
            "Subtotal",
            "Discount",
            "GST",
            "Shipping",
            "Total Amount",
            "Payment Mode",
            "Payment Status",
            "Delivered At",
        ];

        const valuesMatrix = mappedRows.map((r) => [
            r.orderDate,
            r.orderNumber,
            r.orderType,
            r.orderBucket,
            r.status,
            r.customerName,
            r.customerPhone,
            r.customerEmail,
            r.city,
            r.pincode,
            r.deliveryAddress,
            r.vendorOrderNumbers,
            r.ridersSummary,
            r.itemsSummary,
            r.totalItems,
            r.subtotal,
            r.discount,
            r.gstAmount,
            r.shippingCharge,
            r.totalAmount,
            r.paymentMode,
            r.paymentStatus,
            r.deliveredAt,
        ]);

        return this.formatExportOutput(
            filters,
            "Admin Orders Export",
            "orders",
            headers,
            valuesMatrix,
            mappedRows,
            summary
        );
    }

    private mapRiderOrderRow(
        order: any,
        vendorProfileMap: Map<string, any>
    ): Record<string, any> {
        const vendorId = this.getId(order?.vendor);
        const vendorProfile = vendorId ? vendorProfileMap.get(vendorId) : null;
        const storeName =
            order?.vendorType === "custom"
                ? order?.customVendor?.name || "Custom Vendor"
                : vendorProfile?.storeName ||
                  this.fullName(order?.vendor) ||
                  order?.vendor?.mobileNumber ||
                  "";

        const customerName =
            this.fullName(order?.user) || order?.shippingAddress?.name || "";
        const customerPhone =
            order?.shippingAddress?.phone || order?.user?.mobileNumber || "";
        const riderName = this.fullName(order?.driver?.user) || "";
        const riderPhone = order?.driver?.user?.mobileNumber || "";
        const vehicleNumber = order?.driver?.vehicleNumber || "";

        const items = Array.isArray(order?.items) ? order.items : [];
        const totalItems = items.reduce(
            (sum: number, i: any) => sum + Number(i?.quantity || 0),
            0
        );
        const itemsSummary = items
            .map((i: any) => `${i?.name || "Item"} x${Number(i?.quantity || 0)}`)
            .join("; ");

        const bucket = classifyRiderOrderBucket(order);

        return {
            _id: this.getId(order?._id),
            orderDate: formatBusinessDateTimeString(order?.createdAt),
            orderNumber: order?.orderNumber || "",
            vendorOrderNumber: order?.vendorOrderNumber || "",
            orderBucket: bucket,
            isCompleted: bucket === "successful",
            status: order?.status || "",
            sellerStatus: order?.sellerStatus || "",
            deliveryStatus: order?.deliveryStatus || "",
            storeName,
            vendorType: order?.vendorType || "system",
            customerName,
            customerPhone,
            city: order?.shippingAddress?.city || "",
            pincode:
                order?.shippingAddress?.pincode ||
                order?.shippingAddress?.postalCode ||
                "",
            deliveryAddress: this.formatAddress(order?.shippingAddress),
            riderName,
            riderPhone,
            vehicleNumber,
            itemsSummary,
            totalItems,
            subtotal: Number(order?.subtotal || 0),
            discount: Number(order?.discount || 0),
            gstAmount: Number(order?.gstAmount || 0),
            shippingCharge: Number(order?.shippingCharge || 0),
            totalAmount: Number(order?.totalAmount || 0),
            paymentMode: order?.paymentMode || "",
            paymentStatus: order?.paymentStatus || "",
            deliveredAt: formatBusinessDateTimeString(order?.deliveredAt),
        };
    }

    private mapParentOrderRow(
        order: any,
        children: any[]
    ): Record<string, any> {
        const customerName =
            this.fullName(order?.user) || order?.shippingAddress?.name || "";
        const customerPhone =
            order?.shippingAddress?.phone || order?.user?.mobileNumber || "";
        const customerEmail = order?.user?.email || "";

        const items = Array.isArray(order?.items) ? order.items : [];
        const totalItems = items.reduce(
            (sum: number, i: any) => sum + Number(i?.quantity || 0),
            0
        );
        const itemsSummary = items
            .map((i: any) => `${i?.name || "Item"} x${Number(i?.quantity || 0)}`)
            .join("; ");

        const vendorOrderNumbers = children
            .map((c) => c?.vendorOrderNumber)
            .filter(Boolean)
            .join(", ");

        const ridersSummary = children
            .map((c) => this.fullName(c?.driver?.user))
            .filter(Boolean)
            .join(", ");

        const bucket = order?.status === "delivered" ? "successful" : "pending";

        return {
            _id: this.getId(order?._id),
            orderDate: formatBusinessDateTimeString(order?.createdAt),
            orderNumber: order?.orderNumber || "",
            orderType: order?.orderType || "",
            orderBucket: bucket,
            isCompleted: bucket === "successful",
            status: order?.status || "",
            customerName,
            customerPhone,
            customerEmail,
            city: order?.shippingAddress?.city || "",
            pincode:
                order?.shippingAddress?.pincode ||
                order?.shippingAddress?.postalCode ||
                "",
            deliveryAddress: this.formatAddress(order?.shippingAddress),
            vendorOrderNumbers,
            ridersSummary,
            itemsSummary,
            totalItems,
            subtotal: Number(order?.subtotal || 0),
            discount: Number(order?.discount || 0),
            gstAmount: Number(order?.gstAmount || 0),
            shippingCharge: Number(order?.shippingCharge || 0),
            totalAmount: Number(order?.totalAmount || 0),
            paymentMode: order?.paymentMode || "",
            paymentStatus: order?.paymentStatus || "",
            deliveredAt: formatBusinessDateTimeString(order?.deliveredAt),
        };
    }

    private computeExportSummary(rows: Record<string, any>[]): Record<string, any> {
        let pendingOrders = 0;
        let successfulOrders = 0;
        let totalOrderValue = 0;

        for (const r of rows) {
            if (r.isCompleted) successfulOrders += 1;
            else pendingOrders += 1;
            totalOrderValue += Number(r.totalAmount || 0);
        }

        return {
            totalOrders: rows.length,
            pendingOrders,
            successfulOrders,
            totalOrderValue: Math.round(totalOrderValue * 100) / 100,
        };
    }

    private async formatExportOutput(
        filters: IAdminOrderExportFilters,
        title: string,
        filePrefix: string,
        headers: string[],
        valuesMatrix: unknown[][],
        mappedRows: Record<string, any>[],
        summary: Record<string, any>
    ): Promise<IAdminOrderExportResult> {
        const fromStr = formatBusinessDateString(filters.fromDate);
        const toStr = formatBusinessDateString(filters.toDate);
        const baseFileName =
            fromStr === toStr
                ? `${filePrefix}-${fromStr}`
                : `${filePrefix}-${fromStr}-to-${toStr}`;

        if (filters.format === "json") {
            return {
                format: "json",
                view: filters.view,
                fileName: `${baseFileName}.json`,
                contentType: "application/json",
                fromDate: filters.fromDate,
                toDate: filters.toDate,
                totalRecords: mappedRows.length,
                rows: mappedRows,
                summary,
            };
        }

        if (filters.format === "csv") {
            const csv = buildCsvDocument(headers, valuesMatrix);
            return {
                format: "csv",
                view: filters.view,
                fileName: `${baseFileName}.csv`,
                contentType: "text/csv; charset=utf-8",
                fromDate: filters.fromDate,
                toDate: filters.toDate,
                totalRecords: mappedRows.length,
                csv,
                summary,
            };
        }

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Orders");

        sheet.addRow([title]).font = { bold: true, size: 14 };
        sheet.addRow(["From Date", fromStr]);
        sheet.addRow(["To Date", toStr]);
        sheet.addRow(["View", filters.view]);
        sheet.addRow(["Bucket", filters.bucket]);
        sheet.addRow(["Total Orders", summary.totalOrders]);
        sheet.addRow(["Pending Orders", summary.pendingOrders]);
        sheet.addRow(["Successful Orders", summary.successfulOrders]);
        sheet.addRow(["Total Order Value", summary.totalOrderValue]);
        sheet.addRow([]);

        const headerRow = sheet.addRow(headers);
        headerRow.font = { bold: true };

        for (const row of valuesMatrix) {
            sheet.addRow(row);
        }

        sheet.columns = headers.map((h) => ({
            width: Math.max(14, Math.min(34, h.length + 6)),
        }));

        const rawBuffer = await workbook.xlsx.writeBuffer();
        const buffer = Buffer.isBuffer(rawBuffer)
            ? rawBuffer
            : Buffer.from(rawBuffer as ArrayBuffer);

        return {
            format: "xlsx",
            view: filters.view,
            fileName: `${baseFileName}.xlsx`,
            contentType:
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fromDate: filters.fromDate,
            toDate: filters.toDate,
            totalRecords: mappedRows.length,
            buffer,
            summary,
        };
    }

    private formatAddress(address: any): string {
        if (!address) return "";
        return [
            address.addressLine1,
            address.addressLine2,
            address.landmark,
            address.city,
            address.state,
            address.pincode || address.postalCode,
        ]
            .filter(Boolean)
            .join(", ");
    }

    private fullName(user: any): string {
        if (!user) return "";
        return [user.firstName || "", user.lastName || ""]
            .join(" ")
            .trim();
    }

    private getId(value: any): string {
        if (!value) return "";
        if (typeof value === "string") return value;
        return String(value?._id || value?.id || value || "");
    }

    private splitValues(value?: string): string[] {
        if (!value) return [];
        return value
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
    }

    private optionalString(value: unknown): string | undefined {
        if (value === undefined || value === null) return undefined;
        const trimmed = String(value).trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }

    private parseView(
        value: unknown,
        fallback: AdminOrderExportView
    ): AdminOrderExportView {
        const str = this.optionalString(value)?.toLowerCase();
        if (!str) return fallback;
        if (str === "rider" || str === "operational" || str === "vendor") return "rider";
        if (str === "parent" || str === "checkout") return "parent";
        throw new Error(`Invalid view "${value}". Allowed values: parent, rider`);
    }

    private parseFormat(value: unknown): AdminOrderExportFormat {
        const str = this.optionalString(value)?.toLowerCase();
        if (!str || str === "xlsx" || str === "excel") return "xlsx";
        if (str === "csv") return "csv";
        if (str === "json") return "json";
        throw new Error(`Invalid format "${value}". Allowed values: xlsx, csv, json`);
    }

    private parseBoolean(value: unknown, fieldName: string): boolean | undefined {
        if (value === undefined || value === null || value === "") return undefined;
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
}
