import { Router } from "express";
import { PlanController } from "../controllers/plan.controller.js";
import { createPlanSchema, updatePlanSchema } from "../validations/plan.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const planRoutes = Router();
const planController = new PlanController();

/**
 * @swagger
 * /api/v1/plans/create:
 *   post:
 *     summary: Create a new subscription plan
 *     tags: [Plans]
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
 *               - displayName
 *               - price
 *               - currency
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *                 pattern: "^[a-zA-Z0-9_]+$"
 *                 example: pro_monthly
 *               displayName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: Pro Monthly
 *               description:
 *                 type: string
 *                 maxLength: 255
 *               price:
 *                 type: number
 *                 minimum: 0
 *                 example: 999
 *               currency:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               billingCycle:
 *                 type: string
 *                 enum: [monthly, yearly]
 *                 default: monthly
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Plan created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
planRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createPlanSchema),
    planController.createPlan
);

/**
 * @swagger
 * /api/v1/plans/getall:
 *   get:
 *     summary: Get all plans
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plans fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
planRoutes.get(
    "/getall",
    authMiddleware,
    planController.getAllPlans
);

/**
 * @swagger
 * /api/v1/plans/getall/q:
 *   get:
 *     summary: Get all plans with pagination and search
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Plans fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
planRoutes.get(
    "/getall/q",
    authMiddleware,
    planController.getAllPlansWithQuery
);

/**
 * @swagger
 * /api/v1/plans/get/{id}:
 *   get:
 *     summary: Get plan by ID
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan fetched successfully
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
planRoutes.get(
    "/get/:id",
    authMiddleware,
    planController.getPlanById
);

/**
 * @swagger
 * /api/v1/plans/update/{id}:
 *   put:
 *     summary: Update a plan
 *     tags: [Plans]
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
 *                 maxLength: 50
 *                 pattern: "^[a-zA-Z0-9_]+$"
 *               displayName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               description:
 *                 type: string
 *                 maxLength: 255
 *               price:
 *                 type: number
 *                 minimum: 0
 *               currency:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               billingCycle:
 *                 type: string
 *                 enum: [monthly, yearly]
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Plan updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
planRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updatePlanSchema),
    planController.updatePlan
);

/**
 * @swagger
 * /api/v1/plans/deactivate/{id}:
 *   put:
 *     summary: Deactivate a plan
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan deactivated successfully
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
planRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    planController.deactivatePlan
);

/**
 * @swagger
 * /api/v1/plans/activate/{id}:
 *   put:
 *     summary: Activate a plan
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Plan activated successfully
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
planRoutes.put(
    "/activate/:id",
    authMiddleware,
    planController.activatePlan
);

/**
 * @swagger
 * /api/v1/plans/with-features:
 *   get:
 *     summary: Get all plans along with their associated features
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plans with features fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
planRoutes.get("/with-features", authMiddleware, planController.getAllPlansWithFeatures);

export default planRoutes;