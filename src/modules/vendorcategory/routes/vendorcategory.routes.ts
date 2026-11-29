import { Router } from "express";

import { VendorCategoryController } from "../controllers/vendorcategory.controller.js";

import {
    createVendorCategorySchema,
    updateVendorCategorySchema,
} from "../validations/vendorcategory.validation.js";

import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { optionalAuthMiddleware } from "../../../middlewares/authmiddleware/optional-auth.middleware.js";
import { categoryClickGuard } from "../middlewares/categoryclick.middleware.js";

const vendorCategoryRoutes = Router();

const controller =
    new VendorCategoryController();

/**
 * ============================================================
 * PROTECTED WRITE APIs
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/vendorcategory/create:
 *   post:
 *     summary: Create a vendor category
 *     tags: [Vendor Categories]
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
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: Groceries
 *               additionalHandling:
 *                 type: object
 *                 properties:
 *                   enabled:
 *                     type: boolean
 *                     example: true
 *                   percentage:
 *                     type: number
 *                     minimum: 0
 *                     example: 5
 *                   maxAmount:
 *                     type: number
 *                     minimum: 0
 *                     example: 50
 *     responses:
 *       201:
 *         description: Category created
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
vendorCategoryRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(
        createVendorCategorySchema
    ),
    controller.create
);

/**
 * EXISTING FLOW PRESERVED.
 *
 * createbulk was already public in your current code.
 * It is intentionally left unchanged in this patch so this
 * deployment does not unexpectedly break any existing caller.
 *
 * We should separately review the security of this route later.
 */
/**
 * @swagger
 * /api/v1/vendorcategory/createbulk:
 *   post:
 *     summary: Bulk create vendor categories
 *     tags: [Vendor Categories]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - name
 *               properties:
 *                 name:
 *                   type: string
 *                   minLength: 2
 *                   maxLength: 100
 *                   example: Electronics
 *                 additionalHandling:
 *                   type: object
 *                   properties:
 *                     enabled:
 *                       type: boolean
 *                     percentage:
 *                       type: number
 *                       minimum: 0
 *                     maxAmount:
 *                       type: number
 *                       minimum: 0
 *     responses:
 *       201:
 *         description: Categories created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
vendorCategoryRoutes.post(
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
 * /api/v1/vendorcategory/getall:
 *   get:
 *     summary: Get all vendor categories
 *     tags: [Vendor Categories]
 *     parameters:
 *       - in: query
 *         name: role
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional caller role (e.g. vendor); non-vendor callers receive clickCount and rank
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
vendorCategoryRoutes.get(
    "/getall",
    controller.getAll
);

/**
 * @swagger
 * /api/v1/vendorcategory/get/{id}:
 *   get:
 *     summary: Get a vendor category by ID
 *     tags: [Vendor Categories]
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
vendorCategoryRoutes.get(
    "/get/:id",
    controller.getById
);

/**
 * @swagger
 * /api/v1/vendorcategory/{categoryId}/click:
 *   post:
 *     summary: Record a click on a vendor category
 *     description: Optional authentication; rate-limited and deduplicated per client/user.
 *     tags: [Vendor Categories]
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         description: MongoDB ObjectId of the vendor category
 *     responses:
 *       200:
 *         description: Category click recorded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       429:
 *         description: Too many requests or duplicate click within dedupe window
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiErrorResponse"
 */
vendorCategoryRoutes.post(
    "/:categoryId/click",
    optionalAuthMiddleware,
    categoryClickGuard,
    controller.recordClick
);

/**
 * ============================================================
 * PROTECTED MANAGEMENT APIs
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/vendorcategory/update/{id}:
 *   put:
 *     summary: Update a vendor category
 *     tags: [Vendor Categories]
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
 *               additionalHandling:
 *                 type: object
 *                 properties:
 *                   enabled:
 *                     type: boolean
 *                   percentage:
 *                     type: number
 *                     minimum: 0
 *                   maxAmount:
 *                     type: number
 *                     minimum: 0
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
vendorCategoryRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(
        updateVendorCategorySchema
    ),
    controller.update
);

/**
 * @swagger
 * /api/v1/vendorcategory/activate/{id}:
 *   put:
 *     summary: Activate a vendor category
 *     tags: [Vendor Categories]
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
vendorCategoryRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activate
);

/**
 * @swagger
 * /api/v1/vendorcategory/deactivate/{id}:
 *   put:
 *     summary: Deactivate a vendor category
 *     tags: [Vendor Categories]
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
vendorCategoryRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivate
);

export default vendorCategoryRoutes;
