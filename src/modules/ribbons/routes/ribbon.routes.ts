import { Router } from "express";
import { RibbonController } from "../controllers/ribbon.controller.js";

import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { createRibbonSchema, updateRibbonSchema } from "../validations/ribbon.validation.js";

const ribbonRoutes = Router();
const controller = new RibbonController();

/**
 * @swagger
 * /api/v1/ribbon/create:
 *   post:
 *     summary: Create a ribbon
 *     tags: [Ribbons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 2
 *                 example: Best Seller
 *               type:
 *                 type: string
 *                 enum: [manual, auto, system]
 *               color:
 *                 type: string
 *                 example: "#FF5733"
 *               textColor:
 *                 type: string
 *                 example: "#FFFFFF"
 *               position:
 *                 type: string
 *                 enum: [top-left, top-right, bottom-left, bottom-right]
 *               priority:
 *                 type: number
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               isGlobal:
 *                 type: boolean
 *               conditions:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - field
 *                     - operator
 *                     - value
 *                   properties:
 *                     field:
 *                       type: string
 *                     operator:
 *                       type: string
 *                       enum: [gt, lt, eq, gte, lte]
 *                     value:
 *                       description: Comparison value
 *     responses:
 *       201:
 *         description: Ribbon created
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
ribbonRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createRibbonSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/ribbon/createbulk:
 *   post:
 *     summary: Bulk create ribbons
 *     tags: [Ribbons]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - title
 *               properties:
 *                 title:
 *                   type: string
 *                 type:
 *                   type: string
 *                   enum: [manual, auto, system]
 *                 color:
 *                   type: string
 *                 textColor:
 *                   type: string
 *                 position:
 *                   type: string
 *                   enum: [top-left, top-right, bottom-left, bottom-right]
 *                 priority:
 *                   type: number
 *                 expiresAt:
 *                   type: string
 *                   format: date-time
 *                 isGlobal:
 *                   type: boolean
 *                 conditions:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       field:
 *                         type: string
 *                       operator:
 *                         type: string
 *                         enum: [gt, lt, eq, gte, lte]
 *                       value:
 *                         description: Comparison value
 *     responses:
 *       201:
 *         description: Ribbons created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
ribbonRoutes.post(
    "/createbulk",
    controller.createBulk
);

/**
 * @swagger
 * /api/v1/ribbon/getall:
 *   get:
 *     summary: Get all ribbons
 *     tags: [Ribbons]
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
ribbonRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/ribbon/get/{id}:
 *   get:
 *     summary: Get a ribbon by ID
 *     tags: [Ribbons]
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
ribbonRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/ribbon/update/{id}:
 *   put:
 *     summary: Update a ribbon
 *     tags: [Ribbons]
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
 *               title:
 *                 type: string
 *                 minLength: 2
 *               type:
 *                 type: string
 *                 enum: [manual, auto, system]
 *               color:
 *                 type: string
 *               textColor:
 *                 type: string
 *               position:
 *                 type: string
 *                 enum: [top-left, top-right, bottom-left, bottom-right]
 *               priority:
 *                 type: number
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               isGlobal:
 *                 type: boolean
 *               conditions:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     field:
 *                       type: string
 *                     operator:
 *                       type: string
 *                       enum: [gt, lt, eq, gte, lte]
 *                     value:
 *                       description: Comparison value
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
ribbonRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateRibbonSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/ribbon/activate/{id}:
 *   put:
 *     summary: Activate a ribbon
 *     tags: [Ribbons]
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
ribbonRoutes.put("/activate/:id", authMiddleware, controller.activate);

/**
 * @swagger
 * /api/v1/ribbon/deactivate/{id}:
 *   put:
 *     summary: Deactivate a ribbon
 *     tags: [Ribbons]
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
ribbonRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

export default ribbonRoutes;