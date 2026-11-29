import { Router } from "express";
import { PaymentMethodController } from "../controllers/paymentmethod.controller.js";
import {
    createPaymentMethodSchema,
    updatePaymentMethodSchema,
} from "../validations/paymentmethod.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const paymentMethodRoutes = Router();
const paymentMethodController = new PaymentMethodController();

/**
 * @swagger
 * /api/v1/paymentmethod/create:
 *   post:
 *     summary: Create a new payment method
 *     tags: [Payment Methods]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, type]
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               type:
 *                 type: string
 *                 enum: [cod, online]
 *               providerConnectionId:
 *                 type: string
 *                 description: Required when type is online; disallowed for cod
 *               isActive:
 *                 type: boolean
 *               priority:
 *                 type: number
 *                 minimum: 1
 *               charges:
 *                 type: object
 *                 required: [type, value]
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [percentage, flat]
 *                   value:
 *                     type: number
 *                     minimum: 0
 *               rules:
 *                 type: object
 *                 properties:
 *                   minAmount:
 *                     type: number
 *                     minimum: 0
 *                   maxAmount:
 *                     type: number
 *                     minimum: 0
 *                   allowedPincodes:
 *                     type: array
 *                     items:
 *                       type: string
 *                   blockedPincodes:
 *                     type: array
 *                     items:
 *                       type: string
 *     responses:
 *       201:
 *         description: Payment method created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentMethodRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createPaymentMethodSchema),
    paymentMethodController.create
);

/**
 * @swagger
 * /api/v1/paymentmethod/getall:
 *   get:
 *     summary: Get all payment methods
 *     tags: [Payment Methods]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payment methods fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
paymentMethodRoutes.get(
    "/getall",
    authMiddleware,
    paymentMethodController.getAll
);

/**
 * @swagger
 * /api/v1/paymentmethod/get/{id}:
 *   get:
 *     summary: Get payment method by ID
 *     tags: [Payment Methods]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Payment method fetched successfully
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
paymentMethodRoutes.get(
    "/get/:id",
    authMiddleware,
    paymentMethodController.getById
);

/**
 * @swagger
 * /api/v1/paymentmethod/update/{id}:
 *   put:
 *     summary: Update payment method by ID
 *     tags: [Payment Methods]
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
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               type:
 *                 type: string
 *                 enum: [cod, online]
 *               providerConnectionId:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               priority:
 *                 type: number
 *                 minimum: 1
 *               charges:
 *                 type: object
 *                 required: [type, value]
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [percentage, flat]
 *                   value:
 *                     type: number
 *                     minimum: 0
 *               rules:
 *                 type: object
 *                 properties:
 *                   minAmount:
 *                     type: number
 *                     minimum: 0
 *                   maxAmount:
 *                     type: number
 *                     minimum: 0
 *                   allowedPincodes:
 *                     type: array
 *                     items:
 *                       type: string
 *                   blockedPincodes:
 *                     type: array
 *                     items:
 *                       type: string
 *     responses:
 *       200:
 *         description: Payment method updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentMethodRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updatePaymentMethodSchema),
    paymentMethodController.update
);

/**
 * @swagger
 * /api/v1/paymentmethod/activate/{id}:
 *   put:
 *     summary: Activate payment method by ID
 *     tags: [Payment Methods]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Payment method activated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
paymentMethodRoutes.put(
    "/activate/:id",
    authMiddleware,
    paymentMethodController.activate
);

/**
 * @swagger
 * /api/v1/paymentmethod/deactivate/{id}:
 *   put:
 *     summary: Deactivate payment method by ID
 *     tags: [Payment Methods]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Payment method deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
paymentMethodRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    paymentMethodController.deactivate
);

/**
 * @swagger
 * /api/v1/paymentmethod/delete/{id}:
 *   delete:
 *     summary: Delete payment method by ID
 *     tags: [Payment Methods]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Payment method deleted successfully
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
paymentMethodRoutes.delete(
    "/delete/:id",
    authMiddleware,
    paymentMethodController.delete
);

export default paymentMethodRoutes;