import { Router } from "express";

import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

import { ProductViewController } from "../controllers/productview.controller.js";

const productViewRoutes =
    Router();

const controller =
    new ProductViewController();

/**
 * @swagger
 * /api/v1/productview/view/{productId}:
 *   post:
 *     summary: Record a product view for the authenticated user
 *     tags: [Product Views]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the product
 *     responses:
 *       200:
 *         description: View added
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productViewRoutes.post(
    "/view/:productId",
    authMiddleware,
    controller.addView
);

/**
 * @swagger
 * /api/v1/productview/recentlyviewed:
 *   get:
 *     summary: Get recently viewed products for the authenticated user
 *     tags: [Product Views]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 20
 *         description: Maximum number of recently viewed products to return
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productViewRoutes.get(
    "/recentlyviewed",
    authMiddleware,
    controller.getRecentlyViewed
);

export default productViewRoutes;