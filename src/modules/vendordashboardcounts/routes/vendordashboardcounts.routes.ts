import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { VendorDashboardCountsController } from "../controllers/vendordashboardcounts.controller.js";

const vendorDashboardCountsRoutes = Router();
const controller = new VendorDashboardCountsController();

/**
 * @swagger
 * /api/v1/vendordashboard/counts:
 *   get:
 *     summary: Get vendor dashboard counts
 *     description: Returns aggregated dashboard counts (orders, products, revenue, etc.) for the authenticated vendor.
 *     tags: [Vendor Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard counts fetched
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
vendorDashboardCountsRoutes.get(
    "/counts",
    authMiddleware,
    controller.getCounts
);

export default vendorDashboardCountsRoutes;