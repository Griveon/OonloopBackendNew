import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { VendorAccountStatementController } from "../controllers/vendoraccountstatement.controller.js";

const vendorAccountStatementRoutes = Router();

const controller = new VendorAccountStatementController();

/**
 * @swagger
 * /api/v1/vendoraccountstatements/get:
 *   post:
 *     summary: Get vendor account statement
 *     description: Fetches paginated account statement entries for the authenticated vendor with optional date range and status filters.
 *     tags: [Vendor Account Statements]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fromDate: { type: string, example: "01-01-2026", description: "Start date in MM-DD-YYYY format" }
 *               toDate: { type: string, example: "01-31-2026", description: "End date in MM-DD-YYYY format" }
 *               status: { type: string, example: "all", description: "Filter by order/settlement status or 'all'" }
 *               page: { type: integer, minimum: 1, default: 1 }
 *               limit: { type: integer, minimum: 1, default: 10 }
 *     responses:
 *       200:
 *         description: Vendor account statement fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorAccountStatementRoutes.post(
    "/get",
    authMiddleware,
    controller.getVendorAccountStatement
);

/**
 * @swagger
 * /api/v1/vendoraccountstatements/export:
 *   post:
 *     summary: Export vendor account statement as Excel
 *     description: Generates and downloads an `.xlsx` Excel file of the authenticated vendor's account statement.
 *     tags: [Vendor Account Statements]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fromDate: { type: string, example: "01-01-2026", description: "Start date in MM-DD-YYYY format" }
 *               toDate: { type: string, example: "01-31-2026", description: "End date in MM-DD-YYYY format" }
 *               status: { type: string, example: "all", description: "Filter by order/settlement status or 'all'" }
 *     responses:
 *       200:
 *         description: Excel file download
 *         content:
 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorAccountStatementRoutes.post(
    "/export",
    authMiddleware,
    controller.exportVendorAccountStatementExcel
);

export default vendorAccountStatementRoutes;