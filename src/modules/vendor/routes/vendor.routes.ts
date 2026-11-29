import { Router } from "express";

import { NearbyUserVendorsController } from "../controllers/nearbyuservendors.controller.js";
import { VendorProductsController } from "../controllers/vendorproducts.controller.js";
import { VendorProductDetailsController } from "../controllers/vendorproductdetails.controller.js";
import { NearbyVendorProductsController } from "../controllers/nearbyvendorproducts.controller.js";
import { MinimalNearbyProductsByCategoriesController } from "../controllers/minimalnearbyproductsbycategories.controller.js";
import { CategoryProductsController } from "../controllers/categorywiseproducts.controller.js";

const vendorRoutes = Router();

const controller =
    new NearbyUserVendorsController();

const vendorProductsController =
    new VendorProductsController();

const vendorProductDetailsController =
    new VendorProductDetailsController();

const nearbyVendorProductsController =
    new NearbyVendorProductsController();

const minimalNearbyProductsByCategoriesController =
    new MinimalNearbyProductsByCategoriesController();

const categoryProductsController =
    new CategoryProductsController();

/**
 * ============================================================
 * PUBLIC CUSTOMER DISCOVERY APIs
 * ============================================================
 *
 * These routes intentionally do NOT require authentication.
 *
 * Guests and authenticated users can both:
 * - find nearby vendors
 * - browse vendor products
 * - open product details
 * - browse nearby category products
 *
 * Authentication will still be enforced on private APIs such as:
 * cart, orders, addresses, checkout, payments, etc.
 */

/**
 * @swagger
 * /api/v1/vendors/nearby:
 *   get:
 *     summary: Get nearby vendors
 *     description: Public discovery endpoint returning active vendors near the given coordinates.
 *     tags: [Vendors]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         required: true
 *         schema: { type: number, format: double, example: 22.3072 }
 *         description: Customer latitude
 *       - in: query
 *         name: longitude
 *         required: true
 *         schema: { type: number, format: double, example: 73.1812 }
 *         description: Customer longitude
 *       - in: query
 *         name: maxDistance
 *         required: false
 *         schema: { type: integer, default: 10000 }
 *         description: Search radius in meters
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *     responses:
 *       200:
 *         description: Nearby vendors fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/nearby",
    controller.getNearbyVendors
);

/**
 * @swagger
 * /api/v1/vendors/vendorwithproducts/{vendorId}:
 *   get:
 *     summary: Get vendor store with products
 *     description: Public endpoint returning vendor store details, categories, and paginated products with optional filters.
 *     tags: [Vendors]
 *     parameters:
 *       - in: path
 *         name: vendorId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *         description: Vendor MongoDB ObjectId
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema: { type: string }
 *         description: Alias for search query string
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema: { type: string }
 *         description: Alias for search query string
 *       - in: query
 *         name: category
 *         required: false
 *         schema: { type: string }
 *         description: Filter by category ID or slug
 *       - in: query
 *         name: minPrice
 *         required: false
 *         schema: { type: number }
 *       - in: query
 *         name: maxPrice
 *         required: false
 *         schema: { type: number }
 *       - in: query
 *         name: inStock
 *         required: false
 *         schema: { type: boolean }
 *     responses:
 *       200:
 *         description: Vendor details fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Vendor details fetched successfully" }
 *                 data:
 *                   type: object
 *                   properties:
 *                     vendor: { type: object }
 *                     categories: { type: array, items: { type: object } }
 *                     products: { type: array, items: { type: object } }
 *                 meta: { $ref: "#/components/schemas/PaginationMeta" }
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/vendorwithproducts/:vendorId",
    vendorProductsController.getVendorWithProducts
);

/**
 * @swagger
 * /api/v1/vendors/{vendorId}/product/{productId}:
 *   get:
 *     summary: Get vendor product details
 *     description: Public endpoint returning detailed information for a specific product belonging to a vendor.
 *     tags: [Vendors]
 *     parameters:
 *       - in: path
 *         name: vendorId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0e" }
 *     responses:
 *       200:
 *         description: Product details fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/:vendorId/product/:productId",
    vendorProductDetailsController.getVendorProductDetails
);

/**
 * @swagger
 * /api/v1/vendors/nearby-products:
 *   get:
 *     summary: Get products from nearby vendors
 *     description: Public endpoint returning products offered by vendors within the specified radius.
 *     tags: [Vendors]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         required: true
 *         schema: { type: number, format: double, example: 22.3072 }
 *       - in: query
 *         name: longitude
 *         required: true
 *         schema: { type: number, format: double, example: 73.1812 }
 *       - in: query
 *         name: maxDistance
 *         required: false
 *         schema: { type: integer, default: 10000 }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *     responses:
 *       200:
 *         description: Nearby vendor products fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/nearby-products",
    nearbyVendorProductsController.getNearbyVendorProducts
);

/**
 * @swagger
 * /api/v1/vendors/nearby-products-by-categories:
 *   get:
 *     summary: Get nearby products grouped by categories
 *     description: Public endpoint returning a minimal list of nearby products grouped by category.
 *     tags: [Vendors]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         required: true
 *         schema: { type: number, format: double, example: 22.3072 }
 *       - in: query
 *         name: longitude
 *         required: true
 *         schema: { type: number, format: double, example: 73.1812 }
 *       - in: query
 *         name: maxDistance
 *         required: false
 *         schema: { type: integer, default: 10000 }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *     responses:
 *       200:
 *         description: Nearby category wise products fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/nearby-products-by-categories",
    minimalNearbyProductsByCategoriesController.getNearbyCategoryWiseProducts
);

/**
 * @swagger
 * /api/v1/vendors/category-wise-nearby-products:
 *   get:
 *     summary: Get category-wise nearby products
 *     description: Public endpoint returning nearby products filtered by vendor category, product category, L2 category, vendor, or search keyword.
 *     tags: [Vendors]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         required: true
 *         schema: { type: number, format: double, example: 22.3072 }
 *       - in: query
 *         name: longitude
 *         required: true
 *         schema: { type: number, format: double, example: 73.1812 }
 *       - in: query
 *         name: maxDistance
 *         required: false
 *         schema: { type: integer, default: 10000 }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: categoryId
 *         required: false
 *         schema: { type: string, default: "all" }
 *         description: Vendor category ObjectId or "all"
 *       - in: query
 *         name: productCategoryId
 *         required: false
 *         schema: { type: string, default: "all" }
 *         description: Product category ObjectId or "all" (also accepts subcategoryId)
 *       - in: query
 *         name: subcategoryId
 *         required: false
 *         schema: { type: string }
 *         description: Alias for productCategoryId
 *       - in: query
 *         name: l2CategoryId
 *         required: false
 *         schema: { type: string }
 *         description: Level-2 category ObjectId or "all"
 *       - in: query
 *         name: l2CategoryName
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema: { type: string }
 *         description: Filter by specific vendor ObjectId
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Category products fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/category-wise-nearby-products",
    categoryProductsController.getCategoryProducts
);

/**
 * @swagger
 * /api/v1/vendors/category-subcategories:
 *   get:
 *     summary: Get subcategories for a vendor category
 *     description: Public discovery endpoint returning subcategories for a given vendor categoryId, "all", or "restaurant"/"restaurants".
 *     tags: [Vendors]
 *     parameters:
 *       - in: query
 *         name: categoryId
 *         required: false
 *         schema: { type: string, default: "all" }
 *         description: Vendor category ObjectId, "all", "restaurant", or "restaurants"
 *     responses:
 *       200:
 *         description: Sub categories fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/category-subcategories",
    categoryProductsController.getSubCategories
);

/**
 * @swagger
 * /api/v1/vendors/restaurants:
 *   get:
 *     summary: Discover nearby restaurants
 *     description: Public restaurant discovery endpoint returning nearby restaurants, categories, and pagination metadata.
 *     tags: [Vendors]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         required: true
 *         schema: { type: number, format: double, example: 22.3072 }
 *       - in: query
 *         name: longitude
 *         required: true
 *         schema: { type: number, format: double, example: 73.1812 }
 *       - in: query
 *         name: maxDistance
 *         required: false
 *         schema: { type: integer, default: 10000 }
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         required: false
 *         schema: { type: integer, default: 12 }
 *       - in: query
 *         name: categoryId
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: l2CategoryId
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: l2CategoryName
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: productCategoryId
 *         required: false
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: searchKeywords
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: keyword
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Restaurants fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Restaurants fetched successfully" }
 *                 data: { type: array, items: { type: object } }
 *                 categories: { type: array, items: { type: object } }
 *                 categoryList: { type: array, items: { type: object } }
 *                 meta: { $ref: "#/components/schemas/PaginationMeta" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorRoutes.get(
    "/restaurants",
    categoryProductsController.getRestaurants
);

export default vendorRoutes;