export type AdminOrderBucket =
    | "all"
    | "pending"
    | "successful";

export type AdminRiderTab =
    | "all"
    | "available"
    | "active"
    | "completed";

export type AdminRiderOrderSortBy =
    | "createdAt"
    | "updatedAt"
    | "deliveredAt"
    | "totalAmount";

export type AdminOrderSortOrder = "asc" | "desc";

export interface IAdminRiderOrderFilters {
    page: number;
    limit: number;
    bucket: AdminOrderBucket;
    riderTab: AdminRiderTab;
    excludeCancelled: boolean;
    includeInactive: boolean;
    search?: string;
    status?: string;
    sellerStatus?: string;
    deliveryStatus?: string;
    paymentStatus?: string;
    paymentMode?: string;
    vendorType?: string;
    driverId?: string;
    vendorId?: string;
    userId?: string;
    hasDriver?: boolean;
    fromDate?: Date;
    toDate?: Date;
    sortBy: AdminRiderOrderSortBy;
    sortOrder: AdminOrderSortOrder;
}

export interface IAdminRiderOrdersSummary {
    totalOrders: number;
    pendingOrders: number;
    successfulOrders: number;
    availableOrders: number;
    assignedActiveOrders: number;
    unassignedOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    returnedOrders: number;
    failedOrders: number;
    totalOrderValue: number;
}

export interface IAdminRiderOrdersPagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface IAdminRiderOrdersResult {
    orders: any[];
    pagination: IAdminRiderOrdersPagination;
    summary: IAdminRiderOrdersSummary;
}

export interface IAdminAssignDriverInput {
    driverId?: string | null;
    unassign?: boolean;
    resetDeliveryStatus?: boolean;
    remark?: string;
}

export interface IAdminDriverListFilters {
    page: number;
    limit: number;
    search?: string;
    isOnline?: boolean;
    profileStatus?: string;
    isVerified?: boolean;
}
