import { Router } from "express";
import { VendorSubscriptionController } from "../controllers/vendorsubscription.controller.js";
import {
    createVendorSubscriptionSchema,
    updateVendorSubscriptionSchema,
} from "../validations/vendorsubscription.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const vendorSubscriptionRoutes = Router();
const controller = new VendorSubscriptionController();

/**
 * @swagger
 * /api/v1/vendorsubscription/create:
 *   post:
 *     summary: Create a vendor subscription
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - user
 *               - plan
 *               - startDate
 *               - endDate
 *               - billingCycle
 *             properties:
 *               user:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               plan:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0e
 *               status:
 *                 type: string
 *                 enum: [active, cancelled, expired, pending]
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               billingCycle:
 *                 type: string
 *                 enum: [monthly, yearly]
 *               autoRenew:
 *                 type: boolean
 *               features:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - feature
 *                     - value
 *                   properties:
 *                     feature:
 *                       type: string
 *                       minLength: 24
 *                       maxLength: 24
 *                     value:
 *                       oneOf:
 *                         - type: number
 *                         - type: boolean
 *               paymentTransactionId:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               externalPaymentId:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Subscription created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorSubscriptionRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createVendorSubscriptionSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/vendorsubscription/get/{id}:
 *   get:
 *     summary: Get vendor subscription by ID
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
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
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
vendorSubscriptionRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getById
);

/**
 * @swagger
 * /api/v1/vendorsubscription/getbyuser/{id}:
 *   get:
 *     summary: Get vendor subscriptions by user ID
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         description: MongoDB ObjectId of the vendor user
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
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
vendorSubscriptionRoutes.get(
    "/getbyuser/:id",
    authMiddleware,
    controller.getSubscriptionByUser
);

/**
 * @swagger
 * /api/v1/vendorsubscription/get-active-subscription/{id}:
 *   get:
 *     summary: Get active subscription for the authenticated vendor
 *     description: Note - Route defines `:id` path param, while the controller reads `req.user.id` from the JWT token.
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Active subscription fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorSubscriptionRoutes.get(
    "/get-active-subscription/:id",
    authMiddleware,
    controller.getActiveByUser
);

/**
 * @swagger
 * /api/v1/vendorsubscription/getall:
 *   get:
 *     summary: Get all vendor subscriptions
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorSubscriptionRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAll
);

/**
 * @swagger
 * /api/v1/vendorsubscription/update/{id}:
 *   put:
 *     summary: Update a vendor subscription
 *     tags: [Vendor Subscriptions]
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
 *               plan:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               status:
 *                 type: string
 *                 enum: [active, cancelled, expired, pending]
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               billingCycle:
 *                 type: string
 *                 enum: [monthly, yearly]
 *               autoRenew:
 *                 type: boolean
 *               features:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - feature
 *                     - value
 *                   properties:
 *                     feature:
 *                       type: string
 *                       minLength: 24
 *                       maxLength: 24
 *                     value:
 *                       oneOf:
 *                         - type: number
 *                         - type: boolean
 *               paymentTransactionId:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               externalPaymentId:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               cancelledAt:
 *                 type: string
 *                 format: date-time
 *               expiredAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorSubscriptionRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateVendorSubscriptionSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/vendorsubscription/delete/{id}:
 *   delete:
 *     summary: Soft delete a vendor subscription
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
vendorSubscriptionRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.delete
);

/**
 * @swagger
 * /api/v1/vendorsubscription/deactivate/{id}:
 *   put:
 *     summary: Deactivate a vendor subscription
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
vendorSubscriptionRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivate
);

/**
 * @swagger
 * /api/v1/vendorsubscription/activate/{id}:
 *   put:
 *     summary: Activate a vendor subscription
 *     tags: [Vendor Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Activated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
vendorSubscriptionRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activate
);

export default vendorSubscriptionRoutes;