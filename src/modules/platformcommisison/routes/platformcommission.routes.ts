import { Router } from "express";
import { PlatformCommissionController } from "../controllers/platformcommission.controller.js";
import {
    createPlatformCommissionSchema,
    updatePlatformCommissionSchema,
} from "../validations/platformcommission.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const platformCommissionRoutes = Router();
const controller = new PlatformCommissionController();

/**
 * @swagger
 * /api/v1/platformcommission/create:
 *   post:
 *     summary: Create platform commission configuration
 *     tags: [Platform Commission]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [type, value]
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [percentage, fixed]
 *               value:
 *                 type: number
 *                 minimum: 0
 *               minAmount:
 *                 type: number
 *               maxAmount:
 *                 type: number
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Commission created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
platformCommissionRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createPlatformCommissionSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/platformcommission/getall:
 *   get:
 *     summary: Get all platform commission configurations
 *     tags: [Platform Commission]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Commissions fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
platformCommissionRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/platformcommission/get/{id}:
 *   get:
 *     summary: Get platform commission by ID
 *     tags: [Platform Commission]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Commission fetched successfully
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
platformCommissionRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/platformcommission/update/{id}:
 *   put:
 *     summary: Update platform commission by ID
 *     tags: [Platform Commission]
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
 *               type:
 *                 type: string
 *                 enum: [percentage, fixed]
 *               value:
 *                 type: number
 *                 minimum: 0
 *               minAmount:
 *                 type: number
 *               maxAmount:
 *                 type: number
 *               isActive:
 *                 type: boolean
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Commission updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
platformCommissionRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updatePlatformCommissionSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/platformcommission/deactivate/{id}:
 *   put:
 *     summary: Deactivate platform commission by ID
 *     tags: [Platform Commission]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Commission deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
platformCommissionRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

/**
 * @swagger
 * /api/v1/platformcommission/activate/{id}:
 *   put:
 *     summary: Activate platform commission by ID
 *     tags: [Platform Commission]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Commission activated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
platformCommissionRoutes.put("/activate/:id", authMiddleware, controller.activate);

export default platformCommissionRoutes;