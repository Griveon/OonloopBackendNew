import { Router } from "express";
import { ProviderConnectionController } from "../controllers/providerconnection.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { createProviderConnectionSchema, updateProviderConnectionSchema } from "../validations/providerconnection.provider.js";

const providerConnectionRoutes = Router();
const providerController = new ProviderConnectionController();

/**
 * @swagger
 * /api/v1/providerconnection/create:
 *   post:
 *     summary: Create a new provider connection
 *     tags: [Provider Connections]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [provider, category, name]
 *             properties:
 *               provider:
 *                 type: string
 *                 enum: [razorpay, stripe, paypal, cashfree, payu, twilio, smtp, shiprocket, delhivery]
 *               category:
 *                 type: string
 *                 enum: [payment, shipping, sms, email]
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               isActive:
 *                 type: boolean
 *               environment:
 *                 type: string
 *                 enum: [test, live]
 *               priority:
 *                 type: number
 *                 minimum: 1
 *                 maximum: 10
 *               credentials:
 *                 type: object
 *                 additionalProperties:
 *                   type: string
 *               webhook:
 *                 type: object
 *                 properties:
 *                   url:
 *                     type: string
 *                     format: uri
 *                   secret:
 *                     type: string
 *                     minLength: 3
 *     responses:
 *       201:
 *         description: Provider connection created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
providerConnectionRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createProviderConnectionSchema),
    providerController.create
);

/**
 * @swagger
 * /api/v1/providerconnection/getall:
 *   get:
 *     summary: Get all provider connections
 *     tags: [Provider Connections]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Provider connections fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
providerConnectionRoutes.get(
    "/getall",
    authMiddleware,
    providerController.getAll
);

/**
 * @swagger
 * /api/v1/providerconnection/get/{id}:
 *   get:
 *     summary: Get provider connection by ID
 *     tags: [Provider Connections]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Provider connection fetched successfully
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
providerConnectionRoutes.get(
    "/get/:id",
    authMiddleware,
    providerController.getById
);

/**
 * @swagger
 * /api/v1/providerconnection/update/{id}:
 *   put:
 *     summary: Update provider connection by ID
 *     tags: [Provider Connections]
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
 *               isActive:
 *                 type: boolean
 *               environment:
 *                 type: string
 *                 enum: [test, live]
 *               priority:
 *                 type: number
 *                 minimum: 1
 *                 maximum: 10
 *               credentials:
 *                 type: object
 *                 additionalProperties:
 *                   type: string
 *               webhook:
 *                 type: object
 *                 properties:
 *                   url:
 *                     type: string
 *                     format: uri
 *                   secret:
 *                     type: string
 *               isDeleted:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Provider connection updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
providerConnectionRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateProviderConnectionSchema),
    providerController.update
);

/**
 * @swagger
 * /api/v1/providerconnection/delete/{id}:
 *   delete:
 *     summary: Delete provider connection by ID
 *     tags: [Provider Connections]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Provider connection deleted successfully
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
providerConnectionRoutes.delete(
    "/delete/:id",
    authMiddleware,
    providerController.delete
);

/**
 * @swagger
 * /api/v1/providerconnection/activate/{id}:
 *   put:
 *     summary: Activate provider connection by ID
 *     tags: [Provider Connections]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Provider connection activated successfully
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
providerConnectionRoutes.put(
    "/activate/:id",
    authMiddleware,
    providerController.activate
);

/**
 * @swagger
 * /api/v1/providerconnection/deactivate/{id}:
 *   put:
 *     summary: Deactivate provider connection by ID
 *     tags: [Provider Connections]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Provider connection deactivated successfully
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
providerConnectionRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    providerController.deactivate
);

export default providerConnectionRoutes;