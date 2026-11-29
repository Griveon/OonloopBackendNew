import { Router } from "express";

import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

import { ProductCategoryController } from "../controllers/productcategory.controller.js";

import {
    createProductCategorySchema,
    updateProductCategorySchema,
} from "../validations/productcategory.validation.js";

const productCategoryRoutes = Router();

const controller =
    new ProductCategoryController();

/**
 * ============================================================
 * PROTECTED WRITE APIs
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/productcategory/create:
 *   post:
 *     summary: Create a product category
 *     tags: [Product Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - vendorCategory
 *               - l1Category
 *               - l2Category
 *               - l3Category
 *               - l4Category
 *             properties:
 *               vendorCategory:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               l1Category:
 *                 type: object
 *                 required:
 *                   - name
 *                   - code
 *                 properties:
 *                   name:
 *                     type: string
 *                     minLength: 2
 *                   code:
 *                     type: string
 *                     minLength: 2
 *               l2Category:
 *                 type: object
 *                 required:
 *                   - name
 *                   - code
 *                 properties:
 *                   name:
 *                     type: string
 *                     minLength: 2
 *                   code:
 *                     type: string
 *                     minLength: 2
 *               l3Category:
 *                 type: object
 *                 required:
 *                   - name
 *                   - code
 *                 properties:
 *                   name:
 *                     type: string
 *                     minLength: 2
 *                   code:
 *                     type: string
 *                     minLength: 2
 *               l4Category:
 *                 type: object
 *                 required:
 *                   - name
 *                   - code
 *                 properties:
 *                   name:
 *                     type: string
 *                     minLength: 2
 *                   code:
 *                     type: string
 *                     minLength: 2
 *               icon:
 *                 type: string
 *     responses:
 *       201:
 *         description: Product category created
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
productCategoryRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(
        createProductCategorySchema
    ),
    controller.create
);

/**
 * EXISTING FLOW PRESERVED.
 *
 * createbulk was already public.
 * We are intentionally not changing its behaviour in this
 * guest-browsing deployment.
 */
/**
 * @swagger
 * /api/v1/productcategory/createbulk:
 *   post:
 *     summary: Bulk create product categories
 *     tags: [Product Categories]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - vendorCategory
 *                 - l1Category
 *                 - l2Category
 *                 - l3Category
 *                 - l4Category
 *               properties:
 *                 vendorCategory:
 *                   type: string
 *                 l1Category:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     code:
 *                       type: string
 *                 l2Category:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     code:
 *                       type: string
 *                 l3Category:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     code:
 *                       type: string
 *                 l4Category:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     code:
 *                       type: string
 *                 icon:
 *                   type: string
 *     responses:
 *       201:
 *         description: Product categories created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
productCategoryRoutes.post(
    "/createbulk",
    controller.createBulk
);

/**
 * ============================================================
 * PUBLIC READ APIs
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/productcategory/getall:
 *   get:
 *     summary: Get all product categories
 *     tags: [Product Categories]
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productCategoryRoutes.get(
    "/getall",
    controller.getAll
);

/**
 * @swagger
 * /api/v1/productcategory/getbyvendorcategory/{vendorCategoryId}:
 *   get:
 *     summary: Get product categories by vendor category ID
 *     tags: [Product Categories]
 *     parameters:
 *       - in: path
 *         name: vendorCategoryId
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         description: MongoDB ObjectId of the vendor category
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productCategoryRoutes.get(
    "/getbyvendorcategory/:vendorCategoryId",
    controller.getByVendorCategory
);

/**
 * @swagger
 * /api/v1/productcategory/get/{id}:
 *   get:
 *     summary: Get a product category by ID
 *     tags: [Product Categories]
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
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productCategoryRoutes.get(
    "/get/:id",
    controller.getById
);

/**
 * ============================================================
 * PROTECTED MANAGEMENT APIs
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/productcategory/update/{id}:
 *   put:
 *     summary: Update a product category
 *     tags: [Product Categories]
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
 *               l1Category:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                   code:
 *                     type: string
 *               l2Category:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                   code:
 *                     type: string
 *               l3Category:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                   code:
 *                     type: string
 *               l4Category:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                   code:
 *                     type: string
 *               icon:
 *                 type: string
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
productCategoryRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(
        updateProductCategorySchema
    ),
    controller.update
);

/**
 * @swagger
 * /api/v1/productcategory/activate/{id}:
 *   put:
 *     summary: Activate a product category
 *     tags: [Product Categories]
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
productCategoryRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activate
);

/**
 * @swagger
 * /api/v1/productcategory/deactivate/{id}:
 *   put:
 *     summary: Deactivate a product category
 *     tags: [Product Categories]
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
productCategoryRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivate
);

export default productCategoryRoutes;