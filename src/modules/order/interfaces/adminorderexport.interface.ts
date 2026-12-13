import type { AdminOrderBucket } from "./adminriderorders.interface.js";

export type AdminOrderExportFormat = "xlsx" | "csv" | "json";
export type AdminOrderExportView = "parent" | "rider";

export interface IAdminOrderExportFilters {
    view: AdminOrderExportView;
    format: AdminOrderExportFormat;
    bucket: AdminOrderBucket;
    excludeCancelled: boolean;
    includeInactive: boolean;
    fromDate: Date;
    toDate: Date;
    status?: string;
    sellerStatus?: string;
    deliveryStatus?: string;
    paymentStatus?: string;
    paymentMode?: string;
    orderType?: string;
    vendorType?: string;
    driverId?: string;
    vendorId?: string;
    userId?: string;
    hasDriver?: boolean;
    search?: string;
}

export interface IAdminOrderExportResult {
    format: AdminOrderExportFormat;
    view: AdminOrderExportView;
    fileName: string;
    contentType: string;
    fromDate: Date;
    toDate: Date;
    totalRecords: number;
    buffer?: Buffer;
    csv?: string;
    rows?: Record<string, any>[];
    summary: Record<string, any>;
}
