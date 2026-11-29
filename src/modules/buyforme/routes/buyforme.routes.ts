import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { BuyForMeController } from "../controllers/buyforme.controller.js";

const buyForMeRoutes = Router();
const c = new BuyForMeController();

// public info
/**
 * @swagger
 * /api/v1/buyforme/pricing:
 *   get:
 *     summary: Get Buy For Me pricing policy and budget presets
 *     tags: [Buy For Me]
 *     responses:
 *       200:
 *         description: Pricing fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 */
buyForMeRoutes.get("/pricing", c.getPricing);

// customer: build the request
/**
 * @swagger
 * /api/v1/buyforme/draft:
 *   post:
 *     summary: Get existing draft or create a new Buy For Me draft request
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Draft request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.post("/draft", authMiddleware, c.draft);

/**
 * @swagger
 * /api/v1/buyforme/{id}/items:
 *   post:
 *     summary: Add an item to a Buy For Me draft request
 *     tags: [Buy For Me]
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
 *             required: [source]
 *             properties:
 *               source:
 *                 type: string
 *                 enum: [catalog, typed, uploaded]
 *               productId:
 *                 type: string
 *                 description: Required when source is catalog
 *               variantId:
 *                 type: string
 *               name:
 *                 type: string
 *                 description: Required when source is typed
 *               image:
 *                 type: string
 *                 description: Required when source is uploaded
 *               quantity:
 *                 type: number
 *                 default: 1
 *               unit:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       201:
 *         description: Item added
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.post("/:id/items", authMiddleware, c.addItem);

/**
 * @swagger
 * /api/v1/buyforme/items/{itemId}:
 *   put:
 *     summary: Update an item in a Buy For Me draft request
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               quantity:
 *                 type: number
 *               unit:
 *                 type: string
 *               name:
 *                 type: string
 *     responses:
 *       200:
 *         description: Item updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.put("/items/:itemId", authMiddleware, c.updateItem);

/**
 * @swagger
 * /api/v1/buyforme/items/{itemId}:
 *   delete:
 *     summary: Remove an item from a Buy For Me draft request
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Item removed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.delete("/items/:itemId", authMiddleware, c.removeItem);

/**
 * @swagger
 * /api/v1/buyforme/{id}/preferred-store:
 *   put:
 *     summary: Set preferred store or source mode for a Buy For Me request
 *     tags: [Buy For Me]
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
 *             properties:
 *               sourceMode:
 *                 type: string
 *                 enum: [no_preference, oonloop_store, named_store]
 *               storeId:
 *                 type: string
 *               storeName:
 *                 type: string
 *               radiusKm:
 *                 type: number
 *     responses:
 *       200:
 *         description: Preferred store set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.put("/:id/preferred-store", authMiddleware, c.setPreferredStore);

/**
 * @swagger
 * /api/v1/buyforme/{id}/delivery:
 *   put:
 *     summary: Set delivery address and coordinates for a Buy For Me request
 *     tags: [Buy For Me]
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
 *             required: [mobileNumber, location]
 *             properties:
 *               fullName:
 *                 type: string
 *               mobileNumber:
 *                 type: string
 *               addressLine1:
 *                 type: string
 *               addressLine2:
 *                 type: string
 *               city:
 *                 type: string
 *               state:
 *                 type: string
 *               pincode:
 *                 type: string
 *               country:
 *                 type: string
 *               location:
 *                 type: object
 *                 required: [lat, lng]
 *                 properties:
 *                   lat:
 *                     type: number
 *                   lng:
 *                     type: number
 *     responses:
 *       200:
 *         description: Delivery set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.put("/:id/delivery", authMiddleware, c.setDelivery);

// customer: budget + submit
/**
 * @swagger
 * /api/v1/buyforme/{id}/quote:
 *   post:
 *     summary: Calculate price quote for a Buy For Me request given a budget
 *     tags: [Buy For Me]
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
 *             required: [budget]
 *             properties:
 *               budget:
 *                 type: number
 *     responses:
 *       200:
 *         description: Price summary
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.post("/:id/quote", authMiddleware, c.quote);

/**
 * @swagger
 * /api/v1/buyforme/{id}/submit:
 *   post:
 *     summary: Submit a Buy For Me draft request
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Request submitted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.post("/:id/submit", authMiddleware, c.submit);

// customer: lists + tracking
/**
 * @swagger
 * /api/v1/buyforme/my:
 *   get:
 *     summary: Get authenticated customer's Buy For Me requests
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *     responses:
 *       200:
 *         description: My requests
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
buyForMeRoutes.get("/my", authMiddleware, c.getMy);

// shopper: offer/accept (before /get/:id and /:id/* so they don't collide)
/**
 * @swagger
 * /api/v1/buyforme/rider/requests:
 *   get:
 *     summary: Get open Buy For Me requests available for shoppers
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Open requests
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
buyForMeRoutes.get("/rider/requests", authMiddleware, c.getOpenRequests);

/**
 * @swagger
 * /api/v1/buyforme/rider/bookings:
 *   get:
 *     summary: Get Buy For Me requests assigned to the authenticated shopper
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: My shopper jobs
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
buyForMeRoutes.get("/rider/bookings", authMiddleware, c.getShopperRequests);

/**
 * @swagger
 * /api/v1/buyforme/get/{id}:
 *   get:
 *     summary: Get Buy For Me request by ID
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Request fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
buyForMeRoutes.get("/get/:id", authMiddleware, c.getById);

/**
 * @swagger
 * /api/v1/buyforme/{id}/track:
 *   get:
 *     summary: Track a Buy For Me request status
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Track status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
buyForMeRoutes.get("/:id/track", authMiddleware, c.track);

/**
 * @swagger
 * /api/v1/buyforme/{id}/accept:
 *   post:
 *     summary: Accept an open Buy For Me request (shopper)
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Request accepted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.post("/:id/accept", authMiddleware, c.accept);

/**
 * @swagger
 * /api/v1/buyforme/{id}/bill:
 *   post:
 *     summary: Record actual bill amount for a Buy For Me request (shopper)
 *     tags: [Buy For Me]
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
 *             required: [actualBillAmount]
 *             properties:
 *               actualBillAmount:
 *                 type: number
 *     responses:
 *       200:
 *         description: Bill recorded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.post("/:id/bill", authMiddleware, c.setBill);

// shopper: per-item status
/**
 * @swagger
 * /api/v1/buyforme/items/{itemId}/status:
 *   put:
 *     summary: Update status and actual price for a Buy For Me item (shopper)
 *     tags: [Buy For Me]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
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
 *                 enum: [requested, available, unavailable, purchased]
 *               actualPrice:
 *                 type: number
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Item status updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
buyForMeRoutes.put("/items/:itemId/status", authMiddleware, c.updateItemStatus);

export default buyForMeRoutes;
