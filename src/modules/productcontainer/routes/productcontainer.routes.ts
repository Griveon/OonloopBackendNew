import { Router } from "express";

import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

import { ProductContainerController } from "../controllers/productcontainer.controller.js";

import { ProductContainerProductsController } from "../controllers/productcontainerproducts.controller.js";

const router = Router();

const controller =
    new ProductContainerController();

const productContainerProductsController =
    new ProductContainerProductsController();

const productContainerRoutes =
    Router();

/**
 * ============================================================
 * PROTECTED CREATE
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/productcontainer/create:
 *   post:
 *     summary: Create a product container
 *     tags: [Product Containers]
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
 *               - type
 *             properties:
 *               title:
 *                 type: string
 *                 example: Featured Electronics
 *               subtitle:
 *                 type: string
 *                 example: Top picks this week
 *               type:
 *                 type: string
 *                 enum: [CATEGORY, PRODUCT_CATEGORY, PRODUCTS]
 *               categories:
 *                 type: array
 *                 items:
 *                   type: string
 *               productCategories:
 *                 type: array
 *                 items:
 *                   type: string
 *               products:
 *                 type: array
 *                 items:
 *                   type: string
 *               bannerImage:
 *                 type: string
 *               position:
 *                 type: number
 *                 default: 0
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Container created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productContainerRoutes.post(
    "/create",
    authMiddleware,
    controller.create
);

/**
 * ============================================================
 * PUBLIC CUSTOMER READ APIS
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/productcontainer/products/{containerId}:
 *   get:
 *     summary: Get products inside a product container
 *     tags: [Product Containers]
 *     parameters:
 *       - in: path
 *         name: containerId
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         description: MongoDB ObjectId of the product container
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
productContainerRoutes.get(
    "/products/:containerId",
    productContainerProductsController.getProducts
);

/**
 * @swagger
 * /api/v1/productcontainer/getall:
 *   get:
 *     summary: Get all product containers
 *     tags: [Product Containers]
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 */
productContainerRoutes.get(
    "/getall",
    controller.getAll
);

/**
 * @swagger
 * /api/v1/productcontainer/get/{id}:
 *   get:
 *     summary: Get a product container by ID
 *     tags: [Product Containers]
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productContainerRoutes.get(
    "/get/:id",
    controller.getById
);

/**
 * ============================================================
 * PROTECTED MANAGEMENT APIS
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/productcontainer/update/{id}:
 *   put:
 *     summary: Update a product container
 *     tags: [Product Containers]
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
 *               subtitle:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [CATEGORY, PRODUCT_CATEGORY, PRODUCTS]
 *               categories:
 *                 type: array
 *                 items:
 *                   type: string
 *               productCategories:
 *                 type: array
 *                 items:
 *                   type: string
 *               products:
 *                 type: array
 *                 items:
 *                   type: string
 *               bannerImage:
 *                 type: string
 *               position:
 *                 type: number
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
 */
productContainerRoutes.put(
    "/update/:id",
    authMiddleware,
    controller.update
);

/**
 * @swagger
 * /api/v1/productcontainer/activate/{id}:
 *   put:
 *     summary: Activate a product container
 *     tags: [Product Containers]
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
 */
productContainerRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activate
);

/**
 * @swagger
 * /api/v1/productcontainer/deactivate/{id}:
 *   put:
 *     summary: Deactivate a product container
 *     tags: [Product Containers]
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
 */
productContainerRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivate
);

export default productContainerRoutes;