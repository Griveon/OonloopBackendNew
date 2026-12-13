import type { Request, Response } from "express";
import { ResponseUtil } from "../../../utils/response.util.js";
import { AdminRiderOrdersService } from "../services/adminriderorders.service.js";
import { AdminOrderExportService } from "../services/adminorderexport.service.js";
import type { AdminOrderExportView } from "../interfaces/adminorderexport.interface.js";

export class AdminRiderOrdersController {
    private service = new AdminRiderOrdersService();
    private exportService = new AdminOrderExportService();

    getRiderOrders = async (req: Request, res: Response) => {
        try {
            const result = await this.service.getRiderOrders(
                req.query as Record<string, unknown>
            );

            return res.status(200).json(
                ResponseUtil.success(
                    "Admin rider-view orders fetched successfully",
                    result
                )
            );
        } catch (error: any) {
            return res
                .status(400)
                .json(
                    ResponseUtil.badRequest(
                        error.message || "Failed to fetch admin rider-view orders"
                    )
                );
        }
    };

    getRiderOrderById = async (req: Request, res: Response) => {
        try {
            const rawId = req.params.vendorOrderId ?? req.params.id;
            const vendorOrderId = Array.isArray(rawId) ? rawId[0] : rawId;

            if (!vendorOrderId) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("vendorOrderId is required"));
            }

            const order = await this.service.getRiderOrderById(vendorOrderId);

            return res.status(200).json(
                ResponseUtil.success(
                    "Admin rider-view order details fetched successfully",
                    order
                )
            );
        } catch (error: any) {
            const status = error.message === "Order not found" ? 404 : 400;
            return res
                .status(status)
                .json(
                    status === 404
                        ? ResponseUtil.notFound(error.message)
                        : ResponseUtil.badRequest(error.message)
                );
        }
    };

    assignDriver = async (req: Request, res: Response) => {
        try {
            const rawId = req.params.vendorOrderId ?? req.params.orderId;
            const vendorOrderId = Array.isArray(rawId) ? rawId[0] : rawId;

            if (!vendorOrderId) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("vendorOrderId is required"));
            }

            const user: any = req.user;
            const adminUserId = user?.id || user?._id?.toString?.() || undefined;

            const updatedOrder = await this.service.assignDriverToOrder(
                vendorOrderId,
                req.body || {},
                adminUserId
            );

            return res.status(200).json(
                ResponseUtil.success(
                    "Rider assignment updated successfully",
                    updatedOrder
                )
            );
        } catch (error: any) {
            return res
                .status(400)
                .json(
                    ResponseUtil.badRequest(
                        error.message || "Failed to update rider assignment"
                    )
                );
        }
    };

    getDrivers = async (req: Request, res: Response) => {
        try {
            const result = await this.service.getDrivers(
                req.query as Record<string, unknown>
            );

            return res.status(200).json(
                ResponseUtil.success("Drivers fetched successfully", result)
            );
        } catch (error: any) {
            return res
                .status(400)
                .json(
                    ResponseUtil.badRequest(
                        error.message || "Failed to fetch drivers"
                    )
                );
        }
    };

    downloadOrders = async (req: Request, res: Response) => {
        return this.handleDownload(req, res, "parent");
    };

    downloadRiderOrders = async (req: Request, res: Response) => {
        return this.handleDownload(req, res, "rider");
    };

    private async handleDownload(
        req: Request,
        res: Response,
        defaultView: AdminOrderExportView
    ) {
        try {
            const result = await this.exportService.exportOrders(
                req.query as Record<string, unknown>,
                defaultView
            );

            if (result.format === "json") {
                return res.status(200).json(
                    ResponseUtil.success("Orders exported successfully", {
                        view: result.view,
                        fileName: result.fileName,
                        fromDate: result.fromDate,
                        toDate: result.toDate,
                        totalRecords: result.totalRecords,
                        summary: result.summary,
                        orders: result.rows || [],
                    })
                );
            }

            res.setHeader("Content-Type", result.contentType);
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="${result.fileName}"`
            );
            res.setHeader(
                "Cache-Control",
                "no-store, no-cache, must-revalidate, private"
            );
            res.setHeader("X-Export-From-Date", result.fromDate.toISOString());
            res.setHeader("X-Export-To-Date", result.toDate.toISOString());
            res.setHeader("X-Export-Total-Records", String(result.totalRecords));

            if (result.format === "csv") {
                return res.status(200).send(result.csv || "");
            }

            return res.status(200).send(result.buffer);
        } catch (error: any) {
            return res
                .status(400)
                .json(
                    ResponseUtil.badRequest(
                        error.message || "Failed to download order data"
                    )
                );
        }
    }
}
