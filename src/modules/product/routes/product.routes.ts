import { Router } from "express";

import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { adminMiddleware } from "../../../middlewares/authmiddleware/admin.middleware.js";

import { ProductController } from "../controllers/product.controller.js";

import {
    createProductSchema,
    adminProductStatusSchema,
    adminBulkProductStatusSchema,
} from "../validations/product.validation.js";

import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

import { upload } from "../../../config/multer.config.js";

import { ProductImageController } from "../controllers/productimage.controller.js";

import { VariantImageController } from "../controllers/variantimage.controller.js";

import { ProductVideoController } from "../controllers/productvideo.controller.js";

import { ProductSearchController } from "../controllers/globalproductsearch.controller.js";
import { optionalAuthMiddleware } from "../../../middlewares/authmiddleware/optional-auth.middleware.js";
import { productViewGuard } from "../middlewares/productview.middleware.js";

const productRoutes = Router();

const controller =
    new ProductController();

const searchController =
    new ProductSearchController();

const productImageController =
    new ProductImageController();

const variantImageController =
    new VariantImageController();

const productVideoController =
    new ProductVideoController();

/**
 * ============================================================
 * PROTECTED VENDOR / MANAGEMENT READ API
 * ============================================================
 *
 * We intentionally keep this protected because "getall"
 * may expose vendor/admin-oriented catalogue information.
 */
/**
 * @swagger
 * /api/v1/product/getall:
 *   get:
 *     summary: Get all products (protected management read)
 *     description: Also mounted at `/api/v1/products/getall`.
 *     tags: [Products]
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
 *       - in: query
 *         name: filter
 *         required: false
 *         schema:
 *           type: string
 *         description: JSON-encoded MongoDB filter object
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema:
 *           type: string
 *         description: Alternate search keyword query
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema:
 *           type: string
 *         description: Alternate search keyword query
 *     responses:
 *       200:
 *         description: Products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAll
);

/**
 * ============================================================
 * PUBLIC CUSTOMER PRODUCT DISCOVERY
 * ============================================================
 */

/**
 * Recent products shown on customer-facing pages.
 *
 * @swagger
 * /api/v1/product/recent_products:
 *   get:
 *     summary: Get recent products by pincode
 *     description: Also mounted at `/api/v1/products/recent_products`.
 *     tags: [Products]
 *     parameters:
 *       - in: query
 *         name: pincode
 *         required: true
 *         schema:
 *           type: string
 *           example: "390007"
 *         description: Delivery pincode to filter available recent products
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 50
 *         description: Maximum number of products to return
 *     responses:
 *       200:
 *         description: Recent products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.get(
    "/recent_products",
    controller.getRecentProducts
);

/**
 * Most viewed products sorted by real customer view activity.
 *
 * @swagger
 * /api/v1/product/most-viewed:
 *   get:
 *     summary: Get most viewed products
 *     description: Also mounted at `/api/v1/products/most-viewed`.
 *     tags: [Products]
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 50
 *         description: Number of items per page (capped at 50)
 *       - in: query
 *         name: pincode
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional delivery pincode filter
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional vendor ObjectId filter
 *       - in: query
 *         name: categoryId
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional category ObjectId filter (also accepts `category`)
 *       - in: query
 *         name: minViews
 *         required: false
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Minimum view count threshold
 *     responses:
 *       200:
 *         description: Most viewed products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.get(
    "/most-viewed",
    controller.getMostViewed
);

/**
 * Most bought products sorted by completed sales quantities.
 *
 * @swagger
 * /api/v1/product/most-bought:
 *   get:
 *     summary: Get most bought products
 *     description: Also mounted at `/api/v1/products/most-bought`.
 *     tags: [Products]
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 50
 *         description: Number of items per page (capped at 50)
 *       - in: query
 *         name: pincode
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional delivery pincode filter
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional vendor ObjectId filter
 *       - in: query
 *         name: categoryId
 *         required: false
 *         schema:
 *           type: string
 *         description: Optional category ObjectId filter (also accepts `category`)
 *       - in: query
 *         name: minSold
 *         required: false
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Minimum sold count threshold
 *     responses:
 *       200:
 *         description: Most bought products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.get(
    "/most-bought",
    controller.getMostBought
);

/**
 * Track customer product-detail view.
 *
 * @swagger
 * /api/v1/product/{productId}/view:
 *   post:
 *     summary: Record a customer product view
 *     description: Optional authentication (`optionalAuthMiddleware`). Protected by `productViewGuard` (dedupes within 30s and rate-limits to 60 requests/min). Also mounted at `/api/v1/products/{productId}/view`.
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the product
 *     responses:
 *       200:
 *         description: Product view recorded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       429:
 *         description: Too many product view requests or duplicate view within 30s
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiErrorResponse"
 */
productRoutes.post(
    "/:productId/view",
    optionalAuthMiddleware,
    productViewGuard,
    controller.recordView
);

/**
 * @swagger
 * /api/v1/product/view/{productId}:
 *   post:
 *     summary: Record a customer product view (alias)
 *     description: Optional authentication (`optionalAuthMiddleware`). Protected by `productViewGuard` (dedupes within 30s and rate-limits to 60 requests/min). Also mounted at `/api/v1/products/view/{productId}`.
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the product
 *     responses:
 *       200:
 *         description: Product view recorded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       429:
 *         description: Too many product view requests or duplicate view within 30s
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiErrorResponse"
 */
productRoutes.post(
    "/view/:productId",
    optionalAuthMiddleware,
    productViewGuard,
    controller.recordView
);

/**
 * Products attached to a publicly visible vendor coupon.
 *
 * @swagger
 * /api/v1/product/getproductsbyvendorcouponid/{couponId}:
 *   get:
 *     summary: Get products attached to a vendor coupon
 *     description: Also mounted at `/api/v1/products/getproductsbyvendorcouponid/{couponId}`.
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: couponId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the vendor coupon
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: Coupon products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
productRoutes.get(
    "/getproductsbyvendorcouponid/:couponId",
    controller.getVendorCouponProducts
);

/**
 * ============================================================
 * PROTECTED VENDOR / MANAGEMENT APIS
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/product/getallbyvendor:
 *   get:
 *     summary: Get all products for a vendor
 *     description: Also mounted at `/api/v1/products/getallbyvendor`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: vendorId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the vendor
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: filter
 *         required: false
 *         schema:
 *           type: string
 *         description: JSON-encoded MongoDB filter object
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Products fetched successfully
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
productRoutes.get(
    "/getallbyvendor",
    authMiddleware,
    controller.getAllByVendor
);

/**
 * @swagger
 * /api/v1/product/searchbyvendor:
 *   get:
 *     summary: Search products for a vendor
 *     description: Also mounted at `/api/v1/products/searchbyvendor`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: vendorId
 *         required: true
 *         schema:
 *           type: string
 *           example: "665f1a2b3c4d5e6f7a8b9c0d"
 *         description: MongoDB ObjectId of the vendor
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema:
 *           type: string
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: Products fetched successfully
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
productRoutes.get(
    "/searchbyvendor",
    authMiddleware,
    controller.searchByVendor
);

/**
 * @swagger
 * /api/v1/product/searchmaincatalog:
 *   get:
 *     summary: Search main catalog products
 *     description: Also mounted at `/api/v1/products/searchmaincatalog`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *         description: Search keyword (one of `search`, `searchKeywords`, or `keyword` is required)
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema:
 *           type: string
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: Main catalog products fetched successfully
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
productRoutes.get(
    "/searchmaincatalog",
    authMiddleware,
    controller.searchMainCatalog
);

/**
 * ============================================================
 * PUBLIC PRODUCT DETAILS
 * ============================================================
 *
 * A guest must be able to open a product before logging in.
 */

/**
 * @swagger
 * /api/v1/product/get/{id}:
 *   get:
 *     summary: Get product details by ID
 *     description: Also mounted at `/api/v1/products/get/{id}`.
 *     tags: [Products]
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Product fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.get(
    "/get/:id",
    controller.getById
);

/**
 * Public customer global search.
 *
 * @swagger
 * /api/v1/product/globalsearch:
 *   get:
 *     summary: Global customer product search
 *     description: Also mounted at `/api/v1/products/globalsearch`.
 *     tags: [Products]
 *     parameters:
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema:
 *           type: string
 *         description: Search keyword (one of `keyword`, `search`, `q`, or `searchKeywords` is required)
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: q
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema:
 *           oneOf:
 *             - type: string
 *             - type: array
 *               items:
 *                 type: string
 *         description: Specific search keyword(s) to match
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *     responses:
 *       200:
 *         description: Search results
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.get(
    "/globalsearch",
    searchController.SearchProducts
);

/**
 * ============================================================
 * PROTECTED CREATE / UPDATE
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/product/create:
 *   post:
 *     summary: Create a new product
 *     description: Also mounted at `/api/v1/products/create`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - vendorId
 *               - category
 *               - productCategory
 *               - name
 *               - slug
 *             properties:
 *               vendorId:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               category:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               productCategory:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               name:
 *                 type: string
 *                 minLength: 2
 *               slug:
 *                 type: string
 *                 minLength: 2
 *               description:
 *                 type: string
 *               variants:
 *                 type: array
 *                 items:
 *                   type: object
 *               attributes:
 *                 type: object
 *               images:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - url
 *                   properties:
 *                     url:
 *                       type: string
 *                     name:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     isPrimary:
 *                       type: boolean
 *                     position:
 *                       type: number
 *               coverImage:
 *                 type: object
 *                 nullable: true
 *                 properties:
 *                   url:
 *                     type: string
 *                   width:
 *                     type: number
 *                   height:
 *                     type: number
 *                   format:
 *                     type: string
 *                   size:
 *                     type: number
 *               mrp:
 *                 type: number
 *               price:
 *                 type: number
 *               customerSellingPrice:
 *                 type: number
 *               productHandlingCharges:
 *                 type: number
 *                 minimum: 0
 *               productHandling:
 *                 type: number
 *                 minimum: 0
 *               stock:
 *                 type: number
 *               isActive:
 *                 type: boolean
 *               isFeatured:
 *                 type: boolean
 *               isTrending:
 *                 type: boolean
 *               returnable:
 *                 type: boolean
 *               ribbon:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               unit:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               minQty:
 *                 type: number
 *               gst:
 *                 type: object
 *               searchKeywords:
 *                 oneOf:
 *                   - type: array
 *                     items:
 *                       type: string
 *                   - type: string
 *               availability:
 *                 type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [always, scheduled]
 *                   fromTime:
 *                     type: string
 *                   toTime:
 *                     type: string
 *                   fromMinutes:
 *                     type: number
 *                     nullable: true
 *                   toMinutes:
 *                     type: number
 *                     nullable: true
 *               isMainCatalogProduct:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Product created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productRoutes.post(
    "/create",
    authMiddleware,
    controller.create
);

/**
 * @swagger
 * /api/v1/product/update/{id}:
 *   put:
 *     summary: Update an existing product
 *     description: Also mounted at `/api/v1/products/update/{id}`.
 *     tags: [Products]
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
 *             description: Partial product fields to update
 *     responses:
 *       200:
 *         description: Product updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productRoutes.put(
    "/update/:id",
    authMiddleware,
    controller.update
);

/**
 * @swagger
 * /api/v1/product/calculatehandling:
 *   post:
 *     summary: Calculate product handling charges
 *     description: Also mounted at `/api/v1/products/calculatehandling`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - sellingPrice
 *               - mrp
 *             properties:
 *               sellingPrice:
 *                 type: number
 *                 description: Selling price (also accepts `price`)
 *                 example: 499
 *               mrp:
 *                 type: number
 *                 example: 599
 *               categoryId:
 *                 type: string
 *                 description: Optional category ObjectId (also accepts `category`)
 *     responses:
 *       200:
 *         description: Product handling calculated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productRoutes.post(
    "/calculatehandling",
    authMiddleware,
    controller.calculateHandling
);

/**
 * ============================================================
 * EXISTING MEDIA UPLOAD FLOW
 * ============================================================
 *
 * IMPORTANT:
 * These routes were already public in your existing production
 * code. They are intentionally left unchanged in this patch
 * so guest browsing changes do not accidentally alter your
 * vendor-management workflow.
 *
 * We should audit these separately later because upload routes
 * normally should have authorization.
 */

/**
 * @swagger
 * /api/v1/product/image/upload:
 *   post:
 *     summary: Upload product images (up to 10)
 *     description: Also mounted at `/api/v1/products/image/upload`.
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - productId
 *               - productImages
 *             properties:
 *               productId:
 *                 type: string
 *                 example: "665f1a2b3c4d5e6f7a8b9c0d"
 *               productImages:
 *                 type: array
 *                 maxItems: 10
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Product images uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.post(
    "/image/upload",
    upload.array(
        "productImages",
        10
    ),
    productImageController.upload
);

/**
 * @swagger
 * /api/v1/product/variant/image/upload:
 *   post:
 *     summary: Upload product variant images (up to 10)
 *     description: Also mounted at `/api/v1/products/variant/image/upload`.
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - productId
 *               - variantImages
 *             properties:
 *               productId:
 *                 type: string
 *                 example: "665f1a2b3c4d5e6f7a8b9c0d"
 *               variantId:
 *                 type: string
 *                 example: "665f1a2b3c4d5e6f7a8b9c0e"
 *               variantImages:
 *                 type: array
 *                 maxItems: 10
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Variant images uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.post(
    "/variant/image/upload",
    upload.array(
        "variantImages",
        10
    ),
    variantImageController.upload
);

/**
 * @swagger
 * /api/v1/product/video/upload:
 *   post:
 *     summary: Upload product video (max 1 file)
 *     description: Also mounted at `/api/v1/products/video/upload`.
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - productId
 *               - productVideos
 *             properties:
 *               productId:
 *                 type: string
 *                 example: "665f1a2b3c4d5e6f7a8b9c0d"
 *               productVideos:
 *                 type: array
 *                 maxItems: 1
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Product videos uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
productRoutes.post(
    "/video/upload",
    upload.array(
        "productVideos",
        1
    ),
    productVideoController.upload
);

/**
 * ============================================================
 * PROTECTED INVENTORY MANAGEMENT
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/product/status/{id}:
 *   put:
 *     summary: Toggle product active status
 *     description: Also mounted at `/api/v1/products/status/{id}`.
 *     tags: [Products]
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
 *             required:
 *               - isActive
 *             properties:
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Product status updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productRoutes.put(
    "/status/:id",
    authMiddleware,
    controller.toggleStatus
);

/**
 * @swagger
 * /api/v1/product/activate/{id}:
 *   put:
 *     summary: Activate a product
 *     description: Sets `isActive` to `true`. Also mounted at `/api/v1/products/activate/{id}`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Product activated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activate
);

/**
 * @swagger
 * /api/v1/product/deactivate/{id}:
 *   put:
 *     summary: Deactivate a product
 *     description: Sets `isActive` to `false`. Also mounted at `/api/v1/products/deactivate/{id}`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Product deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivate
);

/**
 * ============================================================
 * ADMIN PRODUCT MANAGEMENT APIS (ALL VENDOR PRODUCTS)
 * ============================================================
 */

/**
 * @swagger
 * /api/v1/product/admin/all:
 *   get:
 *     summary: Get all vendor products for admin editor & management
 *     description: >
 *       Admin-only paginated listing across all vendors (includes active & inactive products by default),
 *       populated with vendor info, vendor store profile, categories, unit, ribbon, and brand.
 *       Also mounted at `/api/v1/products/admin/all`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema: { type: string }
 *         description: Filter by vendor user ObjectId
 *       - in: query
 *         name: category
 *         required: false
 *         schema: { type: string }
 *         description: Filter by VendorCategory ObjectId
 *       - in: query
 *         name: productCategory
 *         required: false
 *         schema: { type: string }
 *         description: Filter by ProductCategory ObjectId
 *       - in: query
 *         name: isActive
 *         required: false
 *         schema: { type: string, enum: [all, "true", "false"], default: all }
 *       - in: query
 *         name: isFeatured
 *         required: false
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: isTrending
 *         required: false
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: isMainCatalogProduct
 *         required: false
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: sortBy
 *         required: false
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, name, price, stock, soldCount, viewCount]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         required: false
 *         schema: { type: string, enum: [asc, desc], default: desc }
 *     responses:
 *       200:
 *         description: Admin products fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
productRoutes.get(
    "/admin/all",
    authMiddleware,
    adminMiddleware,
    controller.adminGetAll
);

/**
 * @swagger
 * /api/v1/product/admin/get/{id}:
 *   get:
 *     summary: Get full populated product details for admin product editor
 *     description: Admin-only endpoint. Also mounted at `/api/v1/products/admin/get/{id}`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Admin product fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.get(
    "/admin/get/:id",
    authMiddleware,
    adminMiddleware,
    controller.adminGetById
);

/**
 * @swagger
 * /api/v1/product/admin/update/{id}:
 *   put:
 *     summary: Edit any vendor product (Admin Product Editor)
 *     description: >
 *       Admin-only endpoint to edit any vendor's product fields, variants, pricing, handling charges,
 *       images, videos, availability, and catalog flags. Also mounted at `/api/v1/products/admin/update/{id}`.
 *     tags: [Products]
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
 *             description: Partial or full product fields to update
 *     responses:
 *       200:
 *         description: Product updated successfully by admin
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.put(
    "/admin/update/:id",
    authMiddleware,
    adminMiddleware,
    controller.adminUpdate
);

/**
 * @swagger
 * /api/v1/product/admin/activate/{id}:
 *   put:
 *     summary: Activate a vendor product as admin
 *     description: Admin-only endpoint setting `isActive` to `true`. Also mounted at `/api/v1/products/admin/activate/{id}`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Product activated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.put(
    "/admin/activate/:id",
    authMiddleware,
    adminMiddleware,
    controller.activate
);

/**
 * @swagger
 * /api/v1/product/admin/deactivate/{id}:
 *   put:
 *     summary: Deactivate a vendor product as admin
 *     description: Admin-only endpoint setting `isActive` to `false`. Also mounted at `/api/v1/products/admin/deactivate/{id}`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Product deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.put(
    "/admin/deactivate/:id",
    authMiddleware,
    adminMiddleware,
    controller.deactivate
);

/**
 * @swagger
 * /api/v1/product/admin/status/{id}:
 *   put:
 *     summary: Update product status and catalog visibility flags as admin
 *     description: >
 *       Admin-only endpoint to update `isActive` (or `status: "active" | "inactive"`), `isFeatured`,
 *       `isTrending`, and `isMainCatalogProduct`. Also mounted at `/api/v1/products/admin/status/{id}`.
 *     tags: [Products]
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
 *               isActive:
 *                 type: boolean
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *               isFeatured:
 *                 type: boolean
 *               isTrending:
 *                 type: boolean
 *               isMainCatalogProduct:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Product status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
productRoutes.put(
    "/admin/status/:id",
    authMiddleware,
    adminMiddleware,
    validateUsingZOD(adminProductStatusSchema),
    controller.adminUpdateStatus
);

/**
 * @swagger
 * /api/v1/product/admin/bulk-status:
 *   put:
 *     summary: Bulk activate or deactivate vendor products as admin
 *     description: Admin-only endpoint to update `isActive` for up to 100 products at once. Also mounted at `/api/v1/products/admin/bulk-status`.
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productIds, isActive]
 *             properties:
 *               productIds:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 100
 *                 items:
 *                   type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Bulk product status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
productRoutes.put(
    "/admin/bulk-status",
    authMiddleware,
    adminMiddleware,
    validateUsingZOD(adminBulkProductStatusSchema),
    controller.adminBulkStatus
);

/**
 * @swagger
 * /api/v1/product/quantity/{id}:
 *   put:
 *     summary: Increase or decrease product or variant stock quantity
 *     description: Also mounted at `/api/v1/products/quantity/{id}`.
 *     tags: [Products]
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
 *             required:
 *               - type
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [increase, decrease]
 *                 example: increase
 *               qty:
 *                 type: number
 *                 default: 0
 *                 example: 5
 *               variantId:
 *                 type: string
 *                 description: Optional variant subdocument ID
 *     responses:
 *       200:
 *         description: Quantity updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
productRoutes.put(
    "/quantity/:id",
    authMiddleware,
    controller.updateQuantity
);

export default productRoutes;