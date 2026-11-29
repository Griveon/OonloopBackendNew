import { Router } from "express";
import { PlanFeatureController } from "../controllers/planfeature.controller.js";
import { createPlanFeatureSchema, updatePlanFeatureSchema } from "../validations/planfeature.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const planFeatureRoutes = Router();
const controller = new PlanFeatureController();

/**
 * @swagger
 * /api/v1/planfeatures/create:
 *   post:
 *     summary: Assign a feature to a plan
 *     tags: [Plan Features]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - plan
 *               - feature
 *               - value
 *             properties:
 *               plan:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               feature:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0e
 *               value:
 *                 description: Feature value (number or boolean depending on feature type)
 *                 example: 100
 *     responses:
 *       201:
 *         description: Plan feature created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
planFeatureRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createPlanFeatureSchema),
    controller.createPlanFeature
);

/**
 * @swagger
 * /api/v1/planfeatures/get/{id}:
 *   get:
 *     summary: Get plan feature by ID
 *     tags: [Plan Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan feature fetched successfully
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
planFeatureRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getPlanFeatureById
);

/**
 * @swagger
 * /api/v1/planfeatures/getall/{planId}:
 *   get:
 *     summary: Get all features for a plan
 *     tags: [Plan Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: planId
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         description: MongoDB ObjectId of the plan
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Plan features fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
planFeatureRoutes.get(
    "/getall/:planId",
    authMiddleware,
    controller.getAllFeaturesByPlan
);

/**
 * @swagger
 * /api/v1/planfeatures/update/{id}:
 *   put:
 *     summary: Update a plan feature
 *     tags: [Plan Features]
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
 *               feature:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               value:
 *                 description: Feature value (number or boolean depending on feature type)
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Plan feature updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
planFeatureRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updatePlanFeatureSchema),
    controller.updatePlanFeature
);

/**
 * @swagger
 * /api/v1/planfeatures/delete/{id}:
 *   delete:
 *     summary: Delete a plan feature
 *     tags: [Plan Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan feature deleted successfully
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
planFeatureRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.deletePlanFeature
);

/**
 * @swagger
 * /api/v1/planfeatures/deactivate/{id}:
 *   put:
 *     summary: Deactivate a plan feature
 *     tags: [Plan Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan feature deactivated successfully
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
planFeatureRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivatePlanFeature
);

/**
 * @swagger
 * /api/v1/planfeatures/activate/{id}:
 *   put:
 *     summary: Activate a plan feature
 *     tags: [Plan Features]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan feature activated successfully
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
planFeatureRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activatePlanFeature
);

export default planFeatureRoutes;