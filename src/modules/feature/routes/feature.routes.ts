import { Router } from "express";
import { FeatureController } from "../controllers/feature.controller.js";
import { createFeatureSchema, updateFeatureSchema } from "../validations/feature.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const featureRoutes = Router();
const featureController = new FeatureController();

/**
 * @swagger
 * /api/v1/features/create:
 *   post:
 *     summary: Create a new feature
 *     tags: [Features]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - type
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: Max Products
 *               description:
 *                 type: string
 *                 maxLength: 255
 *                 example: Maximum number of products allowed
 *               type:
 *                 type: string
 *                 enum: [number, boolean]
 *                 example: number
 *     responses:
 *       201:
 *         description: Feature created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
featureRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createFeatureSchema),
    featureController.createFeature
);

/**
 * @swagger
 * /api/v1/features/getall:
 *   get:
 *     summary: Get all features
 *     tags: [Features]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Features fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
featureRoutes.get(
    "/getall",
    authMiddleware,
    featureController.getAllFeatures
);

/**
 * @swagger
 * /api/v1/features/get/{id}:
 *   get:
 *     summary: Get feature by ID
 *     tags: [Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Feature fetched successfully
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
featureRoutes.get(
    "/get/:id",
    authMiddleware,
    featureController.getFeatureById
);

/**
 * @swagger
 * /api/v1/features/update/{id}:
 *   put:
 *     summary: Update a feature
 *     tags: [Features]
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
 *               description:
 *                 type: string
 *                 maxLength: 255
 *               type:
 *                 type: string
 *                 enum: [number, boolean]
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Feature updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
featureRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateFeatureSchema),
    featureController.updateFeature
);

/**
 * @swagger
 * /api/v1/features/deactivate/{id}:
 *   put:
 *     summary: Deactivate a feature
 *     tags: [Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Feature deactivated successfully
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
featureRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    featureController.deactivateFeature
);

/**
 * @swagger
 * /api/v1/features/activate/{id}:
 *   put:
 *     summary: Activate a feature
 *     tags: [Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Feature activated successfully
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
featureRoutes.put(
    "/activate/:id",
    authMiddleware,
    featureController.activateFeature
);

export default featureRoutes;