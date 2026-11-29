import { Router } from "express";
import { ProductVariantController } from "../controllers/productvariant.controller.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { createVariantSchema, updateVariantSchema } from "../validations/productvariant.validation.js";

const productVariantRoutes = Router();
const controller = new ProductVariantController();

/**
 * @swagger
 * /api/v1/productvariant/create:
 *   post:
 *     summary: Create a product variant definition
 *     tags: [Product Variants]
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
 *               - label
 *               - inputType
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 example: color
 *               label:
 *                 type: string
 *                 example: Color
 *               inputType:
 *                 type: string
 *                 enum: [text, number, select, color]
 *                 example: color
 *               options:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - value
 *                     - label
 *                   properties:
 *                     value:
 *                       type: string
 *                       example: "#FF0000"
 *                     label:
 *                       type: string
 *                       example: Red
 *                     meta:
 *                       nullable: true
 *               isRequired:
 *                 type: boolean
 *                 example: false
 *               isFilterable:
 *                 type: boolean
 *                 example: true
 *               isGlobal:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Variant created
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
productVariantRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createVariantSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/productvariant/createbulk:
 *   post:
 *     summary: Create multiple product variant definitions in bulk
 *     tags: [Product Variants]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             minItems: 1
 *             items:
 *               type: object
 *               required:
 *                 - name
 *                 - label
 *                 - inputType
 *               properties:
 *                 name:
 *                   type: string
 *                   example: size
 *                 slug:
 *                   type: string
 *                   example: size
 *                 label:
 *                   type: string
 *                   example: Size
 *                 inputType:
 *                   type: string
 *                   enum: [text, number, select, color]
 *                   example: select
 *                 options:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       value:
 *                         type: string
 *                       label:
 *                         type: string
 *                       meta:
 *                         nullable: true
 *                       isActive:
 *                         type: boolean
 *                 isRequired:
 *                   type: boolean
 *                 isFilterable:
 *                   type: boolean
 *                 isGlobal:
 *                   type: boolean
 *                 vendorId:
 *                   type: string
 *                 isActive:
 *                   type: boolean
 *     responses:
 *       201:
 *         description: Bulk variants created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
productVariantRoutes.post(
    "/createbulk",
    controller.createBulk
);

/**
 * @swagger
 * /api/v1/productvariant/getall:
 *   get:
 *     summary: Get all product variant definitions
 *     tags: [Product Variants]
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
productVariantRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/productvariant/get/{id}:
 *   get:
 *     summary: Get a product variant definition by ID
 *     tags: [Product Variants]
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
productVariantRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/productvariant/update/{id}:
 *   put:
 *     summary: Update a product variant definition
 *     tags: [Product Variants]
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
 *               label:
 *                 type: string
 *               inputType:
 *                 type: string
 *                 enum: [text, number, select, color]
 *               options:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - value
 *                     - label
 *                   properties:
 *                     value:
 *                       type: string
 *                     label:
 *                       type: string
 *                     meta:
 *                       nullable: true
 *               isRequired:
 *                 type: boolean
 *               isFilterable:
 *                 type: boolean
 *               isGlobal:
 *                 type: boolean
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
productVariantRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateVariantSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/productvariant/activate/{id}:
 *   put:
 *     summary: Activate a product variant definition
 *     tags: [Product Variants]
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
productVariantRoutes.put("/activate/:id", authMiddleware, controller.activate);

/**
 * @swagger
 * /api/v1/productvariant/deactivate/{id}:
 *   put:
 *     summary: Deactivate a product variant definition
 *     tags: [Product Variants]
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
productVariantRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

export default productVariantRoutes;