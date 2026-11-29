import { Router } from "express";
import { GSTRuleController } from "../controllers/gstrule.controller.js";
import {
    createGSTRuleSchema,
    updateGSTRuleSchema,
} from "../validations/gstrule.validation.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

const router = Router();
const controller = new GSTRuleController();

const gstRuleRoutes = Router();

/**
 * @swagger
 * /api/v1/gstrule/create:
 *   post:
 *     summary: Create a GST rule
 *     tags: [GST Rules]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - hsnCode
 *               - hsnDescription
 *               - igst
 *               - cgst
 *               - sgst
 *             properties:
 *               hsnCode:
 *                 type: string
 *                 minLength: 2
 *                 example: "1001"
 *               hsnDescription:
 *                 type: string
 *                 minLength: 2
 *                 example: Wheat and meslin
 *               igst:
 *                 type: number
 *                 minimum: 0
 *                 example: 5
 *               cgst:
 *                 type: number
 *                 minimum: 0
 *                 example: 2.5
 *               sgst:
 *                 type: number
 *                 minimum: 0
 *                 example: 2.5
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: GST Rule created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/ValidationError"
 */
gstRuleRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createGSTRuleSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/gstrule/createbulk:
 *   post:
 *     summary: Bulk create GST rules
 *     tags: [GST Rules]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - hsnCode
 *                 - hsnDescription
 *                 - igst
 *                 - cgst
 *                 - sgst
 *               properties:
 *                 hsnCode:
 *                   type: string
 *                 hsnDescription:
 *                   type: string
 *                 igst:
 *                   type: number
 *                   minimum: 0
 *                 cgst:
 *                   type: number
 *                   minimum: 0
 *                 sgst:
 *                   type: number
 *                   minimum: 0
 *                 isActive:
 *                   type: boolean
 *     responses:
 *       201:
 *         description: GST Rules processed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
gstRuleRoutes.post(
    "/createbulk",
    controller.createBulk
);

/**
 * @swagger
 * /api/v1/gstrule/getall:
 *   get:
 *     summary: Get all GST rules
 *     tags: [GST Rules]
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
gstRuleRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/gstrule/get/{id}:
 *   get:
 *     summary: Get a GST rule by ID
 *     tags: [GST Rules]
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
gstRuleRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/gstrule/update/{id}:
 *   put:
 *     summary: Update a GST rule
 *     tags: [GST Rules]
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
 *               hsnCode:
 *                 type: string
 *                 minLength: 2
 *               hsnDescription:
 *                 type: string
 *                 minLength: 2
 *               igst:
 *                 type: number
 *                 minimum: 0
 *               cgst:
 *                 type: number
 *                 minimum: 0
 *               sgst:
 *                 type: number
 *                 minimum: 0
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/ValidationError"
 */
gstRuleRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateGSTRuleSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/gstrule/activate/{id}:
 *   put:
 *     summary: Activate a GST rule
 *     tags: [GST Rules]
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
gstRuleRoutes.put("/activate/:id", authMiddleware, controller.activate);

/**
 * @swagger
 * /api/v1/gstrule/deactivate/{id}:
 *   put:
 *     summary: Deactivate a GST rule
 *     tags: [GST Rules]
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
gstRuleRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

export default gstRuleRoutes;