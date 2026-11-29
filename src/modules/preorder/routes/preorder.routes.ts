import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { PreorderController } from "../controllers/preorder.controller.js";
import {
    upsertConfigSchema,
    createOrderSchema,
} from "../validations/preorder.validation.js";

const preorderRoutes = Router();
const controller = new PreorderController();

// ---------------- Customer: listing (public) ----------------
/**
 * @swagger
 * /api/v1/preorder/products:
 *   get:
 *     summary: List nearby preorder products
 *     description: Public endpoint returning paginated preorder-enabled products near the given coordinates.
 *     tags: [Preorders]
 *     parameters:
 *       - in: query
 *         name: lat
 *         required: true
 *         schema: { type: number, format: double, example: 22.3072 }
 *       - in: query
 *         name: lng
 *         required: true
 *         schema: { type: number, format: double, example: 73.1812 }
 *       - in: query
 *         name: maxDistance
 *         required: false
 *         schema: { type: integer }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Preorder products
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/PaginatedResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
preorderRoutes.get("/products", controller.listProducts);

// ---------------- Seller: config ----------------
/**
 * @swagger
 * /api/v1/preorder/config/mine:
 *   get:
 *     summary: Get seller's preorder configurations
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Preorder configs
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
preorderRoutes.get("/config/mine", authMiddleware, controller.getMyConfigs);

/**
 * @swagger
 * /api/v1/preorder/config/{productId}:
 *   post:
 *     summary: Create or update preorder config for a product
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isActive: { type: boolean }
 *               sameDay:
 *                 type: object
 *                 properties:
 *                   enabled: { type: boolean }
 *                   readyWithinHours: { type: number, exclusiveMinimum: 0 }
 *                   cutoffTime: { type: string, example: "16:00", description: "HH:mm (24h) or empty string" }
 *               scheduled:
 *                 type: object
 *                 properties:
 *                   enabled: { type: boolean }
 *                   minLeadDays: { type: integer, minimum: 0 }
 *                   horizonDays: { type: integer, minimum: 1 }
 *                   slots:
 *                     type: array
 *                     items:
 *                       type: object
 *                       required: [label, start, end]
 *                       properties:
 *                         label: { type: string, example: "Morning 9-12" }
 *                         start: { type: string, example: "09:00" }
 *                         end: { type: string, example: "12:00" }
 *     responses:
 *       200:
 *         description: Preorder config saved
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
preorderRoutes.post(
    "/config/:productId",
    authMiddleware,
    validateUsingZOD(upsertConfigSchema),
    controller.upsertConfig
);

/**
 * @swagger
 * /api/v1/preorder/config/{productId}/active:
 *   put:
 *     summary: Toggle preorder config active status
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [isActive]
 *             properties:
 *               isActive: { type: boolean, example: true }
 *     responses:
 *       200:
 *         description: Preorder config updated
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
preorderRoutes.put(
    "/config/:productId/active",
    authMiddleware,
    controller.setConfigActive
);

// ---------------- Seller: incoming orders ----------------
/**
 * @swagger
 * /api/v1/preorder/vendor/orders:
 *   get:
 *     summary: Get incoming preorders for seller
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [pending_payment, placed, preparing, ready, out_for_delivery, delivered, cancelled]
 *     responses:
 *       200:
 *         description: Incoming preorders
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/PaginatedResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
preorderRoutes.get(
    "/vendor/orders",
    authMiddleware,
    controller.getVendorOrders
);

/**
 * @swagger
 * /api/v1/preorder/vendor/orders/{id}/status:
 *   put:
 *     summary: Update incoming preorder status (seller)
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending_payment, placed, preparing, ready, out_for_delivery, delivered, cancelled]
 *     responses:
 *       200:
 *         description: Preorder status updated
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
preorderRoutes.put(
    "/vendor/orders/:id/status",
    authMiddleware,
    controller.updateStatus
);

// ---------------- Customer: orders ----------------
/**
 * @swagger
 * /api/v1/preorder/order:
 *   post:
 *     summary: Create a preorder (customer)
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items, fulfillmentMode, delivery]
 *             properties:
 *               items:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [productId, qty]
 *                   properties:
 *                     productId: { type: string }
 *                     variantId: { type: string }
 *                     qty: { type: integer, minimum: 1 }
 *               fulfillmentMode:
 *                 type: string
 *                 enum: [same_day, scheduled]
 *               scheduledDate:
 *                 type: string
 *                 example: "2026-12-01"
 *                 description: Required when fulfillmentMode is 'scheduled' (YYYY-MM-DD)
 *               slotLabel:
 *                 type: string
 *                 example: "Morning 9-12"
 *                 description: Required when fulfillmentMode is 'scheduled'
 *               delivery:
 *                 type: object
 *                 required: [mobileNumber, location]
 *                 properties:
 *                   fullName: { type: string }
 *                   mobileNumber: { type: string, minLength: 10, maxLength: 15 }
 *                   addressLine1: { type: string }
 *                   addressLine2: { type: string }
 *                   city: { type: string }
 *                   state: { type: string }
 *                   pincode: { type: string }
 *                   country: { type: string }
 *                   location:
 *                     type: object
 *                     required: [lat, lng]
 *                     properties:
 *                       lat: { type: number, minimum: -90, maximum: 90 }
 *                       lng: { type: number, minimum: -180, maximum: 180 }
 *     responses:
 *       201:
 *         description: Preorder created. Proceed to payment.
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
preorderRoutes.post(
    "/order",
    authMiddleware,
    validateUsingZOD(createOrderSchema),
    controller.createOrder
);

/**
 * @swagger
 * /api/v1/preorder/my:
 *   get:
 *     summary: Get customer's preorders
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [pending_payment, placed, preparing, ready, out_for_delivery, delivered, cancelled]
 *     responses:
 *       200:
 *         description: My preorders
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/PaginatedResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
preorderRoutes.get("/my", authMiddleware, controller.getMyOrders);

/**
 * @swagger
 * /api/v1/preorder/get/{id}:
 *   get:
 *     summary: Get preorder by ID
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Preorder fetched
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
preorderRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/preorder/cancel/{id}:
 *   put:
 *     summary: Cancel a preorder
 *     tags: [Preorders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Preorder cancelled
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
preorderRoutes.put("/cancel/:id", authMiddleware, controller.cancel);

export default preorderRoutes;
