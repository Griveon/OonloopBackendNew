import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { ProductReviewController } from "../controllers/productreview.controller.js";

const productReviewRoutes = Router();

const controller =
    new ProductReviewController();

/**
 * @swagger
 * /api/v1/productreview/create:
 *   post:
 *     summary: Create a product review (verified purchase required)
 *     tags: [Product Reviews]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - product
 *               - rating
 *             properties:
 *               product:
 *                 type: string
 *                 example: "665f1a2b3c4d5e6f7a8b9c0d"
 *                 description: MongoDB ObjectId of the product
 *               rating:
 *                 type: number
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 5
 *               title:
 *                 type: string
 *                 example: Great quality
 *               review:
 *                 type: string
 *                 example: Really happy with this product.
 *               images:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - url
 *                   properties:
 *                     url:
 *                       type: string
 *                     name:
 *                       type: string
 *     responses:
 *       200:
 *         description: Review added
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productReviewRoutes.post(
    "/create",
    authMiddleware,
    controller.create
);

/**
 * @swagger
 * /api/v1/productreview/product/{productId}:
 *   get:
 *     summary: Get approved reviews for a product
 *     tags: [Product Reviews]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the product
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 10
 *         description: Number of reviews per page
 *     responses:
 *       200:
 *         description: Reviews fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productReviewRoutes.get(
    "/product/:productId",
    controller.getByProduct
);

/**
 * @swagger
 * /api/v1/productreview/summary/{productId}:
 *   get:
 *     summary: Get rating summary for a product
 *     tags: [Product Reviews]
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
 *         description: Review summary
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productReviewRoutes.get(
    "/summary/:productId",
    controller.getSummary
);

export default productReviewRoutes;