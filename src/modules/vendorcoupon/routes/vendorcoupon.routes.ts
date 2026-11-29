import { Router } from "express";
import { VendorCouponController } from "../controllers/vendorcoupon.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
// import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import {
    createVendorCouponSchema,
    updateVendorCouponSchema,
} from "../validations/vendorcoupon.validation.js";

const vendorCouponRoutes = Router();
const controller = new VendorCouponController();

/**
 * @swagger
 * /api/v1/vendorcoupon/create:
 *   post:
 *     summary: Create a vendor coupon
 *     tags: [Vendor Coupons]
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
 *               - discountType
 *               - discountValue
 *               - couponCode
 *             properties:
 *               vendorId:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               couponType:
 *                 type: string
 *                 enum: [PRODUCT]
 *                 default: PRODUCT
 *               discountType:
 *                 type: string
 *                 enum: [PERCENTAGE, FIXED]
 *               discountValue:
 *                 type: number
 *                 minimum: 0
 *                 example: 10
 *               minOrderValue:
 *                 type: number
 *                 nullable: true
 *                 example: 500
 *               couponCode:
 *                 type: string
 *                 minLength: 3
 *                 example: SAVE10
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Coupon created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorCouponRoutes.post(
    "/create",
    authMiddleware,
    // validateUsingZOD(createVendorCouponSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/vendorcoupon/getall:
 *   get:
 *     summary: Get all vendor coupons (paginated)
 *     tags: [Vendor Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema:
 *           type: string
 *         description: Filter by vendor ID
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
 *         name: isActive
 *         required: false
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: Filter by active status
 *       - in: query
 *         name: discountType
 *         required: false
 *         schema:
 *           type: string
 *           enum: [PERCENTAGE, FIXED]
 *         description: Filter by discount type
 *       - in: query
 *         name: couponType
 *         required: false
 *         schema:
 *           type: string
 *           enum: [PRODUCT]
 *         description: Filter by coupon type
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorCouponRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/vendorcoupon/get/{id}:
 *   get:
 *     summary: Get a vendor coupon by ID
 *     tags: [Vendor Coupons]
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
vendorCouponRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/vendorcoupon/vendor/{vendorId}:
 *   get:
 *     summary: Get coupons by vendor ID
 *     tags: [Vendor Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: vendorId
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1a2b3c4d5e6f7a8b9c0d
 *         description: MongoDB ObjectId of the vendor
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
vendorCouponRoutes.get("/vendor/:vendorId", authMiddleware, controller.getByVendor);

/**
 * @swagger
 * /api/v1/vendorcoupon/update/{id}:
 *   put:
 *     summary: Update a vendor coupon
 *     tags: [Vendor Coupons]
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
 *               discountType:
 *                 type: string
 *                 enum: [PERCENTAGE, FIXED]
 *               discountValue:
 *                 type: number
 *                 minimum: 0
 *               minOrderValue:
 *                 type: number
 *                 nullable: true
 *               description:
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
 */
vendorCouponRoutes.put(
    "/update/:id",
    authMiddleware,
    // validateUsingZOD(updateVendorCouponSchema),
    controller.update
);

/**
 * @swagger
 * /api/v1/vendorcoupon/delete/{id}:
 *   delete:
 *     summary: Delete (soft-deactivate) a vendor coupon
 *     tags: [Vendor Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
vendorCouponRoutes.delete("/delete/:id", authMiddleware, controller.delete);

/**
 * @swagger
 * /api/v1/vendorcoupon/activate/{id}:
 *   put:
 *     summary: Activate a vendor coupon
 *     tags: [Vendor Coupons]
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
vendorCouponRoutes.put("/activate/:id", authMiddleware, controller.activate);

/**
 * @swagger
 * /api/v1/vendorcoupon/deactivate/{id}:
 *   put:
 *     summary: Deactivate a vendor coupon
 *     tags: [Vendor Coupons]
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
vendorCouponRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

export default vendorCouponRoutes;