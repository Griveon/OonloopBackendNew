import { Router } from "express";
import { BrandController } from "../controllers/brand.controller.js";
import {
    createBrandSchema,
    updateBrandSchema,
} from "../validations/brand.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const brandRoutes = Router();
const controller = new BrandController();

/**
 * @swagger
 * /api/v1/brand/create:
 *   post:
 *     summary: Create a brand
 *     tags: [Brands]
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
 *                 example: Acme Foods
 *               slug:
 *                 type: string
 *               vendorId:
 *                 type: string
 *               description:
 *                 type: string
 *               logo:
 *                 type: object
 *                 required:
 *                   - url
 *                 properties:
 *                   url:
 *                     type: string
 *                     format: uri
 *                   name:
 *                     type: string
 *                   alt:
 *                     type: string
 *                   isPrimary:
 *                     type: boolean
 *                   position:
 *                     type: number
 *               banners:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - url
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                     name:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     isPrimary:
 *                       type: boolean
 *                     position:
 *                       type: number
 *               website:
 *                 type: string
 *                 format: uri
 *               metaTitle:
 *                 type: string
 *               metaDescription:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               isFeatured:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Brand created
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
brandRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createBrandSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/brand/getall:
 *   get:
 *     summary: Get all brands (paginated)
 *     tags: [Brands]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 10
 *         description: Number of items per page
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Brands fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
brandRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/brand/get/{id}:
 *   get:
 *     summary: Get a brand by ID
 *     tags: [Brands]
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
brandRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/brand/update/{id}:
 *   put:
 *     summary: Update a brand
 *     tags: [Brands]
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
 *               slug:
 *                 type: string
 *               vendorId:
 *                 type: string
 *               description:
 *                 type: string
 *               logo:
 *                 type: object
 *                 required:
 *                   - url
 *                 properties:
 *                   url:
 *                     type: string
 *                     format: uri
 *                   name:
 *                     type: string
 *                   alt:
 *                     type: string
 *                   isPrimary:
 *                     type: boolean
 *                   position:
 *                     type: number
 *               banners:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - url
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                     name:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     isPrimary:
 *                       type: boolean
 *                     position:
 *                       type: number
 *               website:
 *                 type: string
 *                 format: uri
 *               metaTitle:
 *                 type: string
 *               metaDescription:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               isFeatured:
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
brandRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateBrandSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/brand/activate/{id}:
 *   put:
 *     summary: Activate a brand
 *     tags: [Brands]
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
brandRoutes.put("/activate/:id", authMiddleware, controller.activate);

/**
 * @swagger
 * /api/v1/brand/deactivate/{id}:
 *   put:
 *     summary: Deactivate a brand
 *     tags: [Brands]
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
brandRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

export default brandRoutes;