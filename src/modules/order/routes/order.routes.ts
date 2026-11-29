import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

import { OrderController } from "../controllers/order.controller.js";
import { OrderSummuryController } from "../controllers/ordersummury.controller.js";
import { UserOrdersController } from "../controllers/userorders.controller.js";
import { VendorOrderController } from "../controllers/vendororders.controller.js";
import { DriverOrderController } from "../controllers/driverorders.controller.js";
import { CustomerOrderController } from "../controllers/customerorders.controller.js";

const orderRoutes = Router();

const controller = new OrderController();
const orderSummuryController = new OrderSummuryController();
const userOrdersController = new UserOrdersController();
const vendorOrdersController = new VendorOrderController();
const driverOrderController = new DriverOrderController();
const customerOrderController = new CustomerOrderController();

/**
 * Parent Order APIs
 *
 * OrderModel = customer/payment/checkout parent order.
 * OrderVendorModel = seller/driver operational order.
 */
/**
 * @swagger
 * /api/v1/customerorder/create:
 *   post:
 *     summary: Create a new order
 *     description: >
 *       Creates a parent customer order (`OrderModel`) and corresponding seller operational orders (`OrderVendorModel`).
 *       Also mounted at `/api/v1/vendororder/create`, `/api/v1/adminorders/create`, `/api/v1/driverorders/create`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [user, items, paymentMethod]
 *             properties:
 *               user: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *               items:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [product, quantity]
 *                   properties:
 *                     product: { type: string }
 *                     variant: { type: string, nullable: true }
 *                     quantity: { type: integer, minimum: 1 }
 *                     name: { type: string }
 *                     sku: { type: string }
 *               billingAddress: { $ref: "#/components/schemas/Address" }
 *               shippingAddress: { $ref: "#/components/schemas/Address" }
 *               paymentMethod: { type: string }
 *               paymentTransaction: { type: string }
 *               paymentMode: { type: string, enum: [cod, online], default: online }
 *               paymentStatus: { type: string, enum: [pending, success, failed, refunded], default: pending }
 *               subtotal: { type: number }
 *               discount: { type: number, default: 0 }
 *               gstRuleId: { type: string }
 *               gstAmount: { type: number, default: 0 }
 *               shippingCharge: { type: number, default: 0 }
 *               totalAmount: { type: number }
 *               notes: { type: string }
 *               isActive: { type: boolean, default: true }
 *     responses:
 *       201:
 *         description: Order created successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.post(
    "/create",
    authMiddleware,
    controller.create
);

/**
 * @swagger
 * /api/v1/adminorders/getall:
 *   get:
 *     summary: Get all orders (paginated)
 *     description: >
 *       Fetches paginated parent orders with optional JSON filter.
 *       Also mounted at `/api/v1/customerorder/getall`, `/api/v1/vendororder/getall`, `/api/v1/driverorders/getall`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: filter
 *         required: false
 *         schema: { type: string }
 *         description: JSON-encoded MongoDB filter object
 *     responses:
 *       200:
 *         description: Orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAll
);

/**
 * @swagger
 * /api/v1/customerorder/get/{id}:
 *   get:
 *     summary: Get order by ID
 *     description: >
 *       Fetches a parent order and its associated vendor orders.
 *       Also mounted at `/api/v1/vendororder/get/{id}`, `/api/v1/adminorders/get/{id}`, `/api/v1/driverorders/get/{id}`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Order fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
orderRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getById
);

/**
 * @swagger
 * /api/v1/adminorders/update/{id}:
 *   put:
 *     summary: Update an order by ID
 *     description: >
 *       Updates parent order fields.
 *       Also mounted at `/api/v1/customerorder/update/{id}`, `/api/v1/vendororder/update/{id}`, `/api/v1/driverorders/update/{id}`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object }
 *     responses:
 *       200:
 *         description: Order updated successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/update/:id",
    authMiddleware,
    controller.update
);

/**
 * @swagger
 * /api/v1/adminorders/status/{id}:
 *   put:
 *     summary: Update parent order status
 *     description: >
 *       Updates the overall status of a parent order.
 *       Also mounted at `/api/v1/customerorder/status/{id}`, `/api/v1/vendororder/status/{id}`, `/api/v1/driverorders/status/{id}`.
 *     tags: [Orders]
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
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, placed, processing, partially_ready, ready_for_pickup, partially_shipped, shipped, partially_delivered, delivered, partially_cancelled, cancelled, returned]
 *     responses:
 *       200:
 *         description: Order status updated successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/status/:id",
    authMiddleware,
    controller.updateStatus
);

/**
 * @swagger
 * /api/v1/adminorders/delete/{id}:
 *   delete:
 *     summary: Delete an order by ID
 *     description: >
 *       Deletes a parent order by ID.
 *       Also mounted at `/api/v1/customerorder/delete/{id}`, `/api/v1/vendororder/delete/{id}`, `/api/v1/driverorders/delete/{id}`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Order deleted successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
orderRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.delete
);

/**
 * Order summary
 */
/**
 * @swagger
 * /api/v1/customerorder/summary:
 *   post:
 *     summary: Calculate order summary
 *     description: >
 *       Computes line-item pricing, coupons, platform fee, and totals for a list of cart items before checkout.
 *       Also mounted under `/api/v1/vendororder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [productId, qty]
 *                   properties:
 *                     productId: { type: string }
 *                     variantId: { type: string }
 *                     qty: { type: integer, minimum: 1 }
 *                     couponCode: { type: string }
 *     responses:
 *       200:
 *         description: Order summary fetched
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.post(
    "/summary",
    authMiddleware,
    orderSummuryController.getSummary
);

/**
 * User/customer orders
 */
/**
 * @swagger
 * /api/v1/customerorder/myorders:
 *   get:
 *     summary: Get authenticated customer's orders
 *     description: >
 *       Fetches paginated orders for the logged-in customer.
 *       Also mounted under `/api/v1/vendororder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: filter
 *         required: false
 *         schema: { type: string }
 *         description: JSON-encoded filter object
 *     responses:
 *       200:
 *         description: User orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/myorders",
    authMiddleware,
    controller.getMyOrders
);

/**
 * @swagger
 * /api/v1/customerorder/customer-delivery-otp/{orderId}:
 *   get:
 *     summary: Get customer delivery OTP
 *     description: >
 *       Returns the delivery verification OTP for a customer's order.
 *       Also mounted under `/api/v1/vendororder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: userId
 *         required: false
 *         schema: { type: string }
 *         description: Optional fallback userId if not inferred from JWT
 *     responses:
 *       200:
 *         description: Customer delivery OTP fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.get(
    "/customer-delivery-otp/:orderId",
    authMiddleware,
    customerOrderController.getCustomerDeliveryOtp
);

/**
 * Old customer order route.
 */
/**
 * @swagger
 * /api/v1/customerorder/user/myorders:
 *   get:
 *     summary: Get customer orders (legacy)
 *     description: >
 *       Legacy endpoint for fetching authenticated customer orders.
 *       Also mounted under `/api/v1/vendororder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *     responses:
 *       200:
 *         description: Orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.get(
    "/user/myorders",
    authMiddleware,
    userOrdersController.getUserOrders
);

/**
 * Vendor order flow
 */
/**
 * @swagger
 * /api/v1/vendororder/vendororders:
 *   get:
 *     summary: Get vendor orders
 *     description: >
 *       Fetches paginated operational orders for a vendor (`OrderVendorModel`).
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: vendorId
 *         required: true
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: sellerStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: deliveryStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: paymentStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Vendor orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/vendororders",
    authMiddleware,
    vendorOrdersController.getVendorOrders
);

/**
 * @swagger
 * /api/v1/vendororder/vendor/update-status/{orderId}:
 *   put:
 *     summary: Update vendor order status
 *     description: >
 *       Updates the vendor-side status of an operational order.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [vendorId, status]
 *             properties:
 *               vendorId: { type: string }
 *               status:
 *                 type: string
 *                 enum: [pending, placed, seller_accepted, picking_products, packing_order, ready_for_pickup, cancelled]
 *               remark: { type: string }
 *     responses:
 *       200:
 *         description: Vendor order status updated successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/vendor/update-status/:orderId",
    authMiddleware,
    vendorOrdersController.updateOrderStatus
);

/**
 * @swagger
 * /api/v1/adminorders/admin/orders:
 *   get:
 *     summary: Get admin orders with filters and summary
 *     description: >
 *       Fetches paginated orders with financial summary and extensive admin filters.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: paymentStatus
 *         required: false
 *         schema: { type: string, enum: [pending, success, failed, refunded] }
 *       - in: query
 *         name: paymentMode
 *         required: false
 *         schema: { type: string, enum: [cod, online] }
 *       - in: query
 *         name: orderType
 *         required: false
 *         schema: { type: string, enum: [single_vendor, multi_vendor] }
 *       - in: query
 *         name: userId
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: vendorOrderStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: sellerStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: deliveryStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: hasDriver
 *         required: false
 *         schema: { type: boolean }
 *       - in: query
 *         name: fromDate
 *         required: false
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: toDate
 *         required: false
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: sortBy
 *         required: false
 *         schema: { type: string, enum: [createdAt, updatedAt, totalAmount, subtotal, orderNumber, status, paymentStatus] }
 *       - in: query
 *         name: sortOrder
 *         required: false
 *         schema: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: Admin orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.get(
    "/admin/orders",
    authMiddleware,
    controller.getAdminOrders,
);

/**
 * Old vendor routes.
 */
/**
 * @swagger
 * /api/v1/vendororder/orders:
 *   get:
 *     summary: Get vendor orders (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/vendororder/vendororders`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: vendorId
 *         required: true
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: sellerStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: deliveryStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: paymentStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Vendor orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/orders",
    authMiddleware,
    vendorOrdersController.getVendorOrders
);

/**
 * @swagger
 * /api/v1/vendororder/updateorderstatus/{orderId}:
 *   put:
 *     summary: Update vendor order status (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/vendororder/vendor/update-status/{orderId}`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [vendorId, status]
 *             properties:
 *               vendorId: { type: string }
 *               status:
 *                 type: string
 *                 enum: [pending, placed, seller_accepted, picking_products, packing_order, ready_for_pickup, cancelled]
 *               remark: { type: string }
 *     responses:
 *       200:
 *         description: Vendor order status updated successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/updateorderstatus/:orderId",
    authMiddleware,
    vendorOrdersController.updateOrderStatus
);

/**
 * New driver routes.
 *
 * These support:
 * /driverorders/driver/available-orders
 * /driverorders/driver/take-order/:orderId
 * /driverorders/driver/orders
 */
/**
 * @swagger
 * /api/v1/driverorders/driver/available-orders:
 *   get:
 *     summary: Get available orders for drivers
 *     description: >
 *       Returns unassigned operational orders available for driver pickup.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: sellerStatus
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Available delivery orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/driver/available-orders",
    authMiddleware,
    driverOrderController.getAvailableOrders
);

/**
 * @swagger
 * /api/v1/driverorders/driver/take-order/{orderId}:
 *   put:
 *     summary: Driver accepts an available order
 *     description: >
 *       Assigns the authenticated driver to the vendor order and marks delivery as accepted.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               driverId: { type: string, description: "Optional override if not resolved from JWT" }
 *     responses:
 *       200:
 *         description: Delivery accepted successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/driver/take-order/:orderId",
    authMiddleware,
    driverOrderController.takeOrder
);

/**
 * @swagger
 * /api/v1/driverorders/driver/assign/{orderId}:
 *   put:
 *     summary: Assign a driver to an order
 *     description: >
 *       Assigns a driver to a vendor order.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               driverId: { type: string, description: "DriverProfile ObjectId (optional if resolved from JWT)" }
 *     responses:
 *       200:
 *         description: Driver assigned successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/driver/assign/:orderId",
    authMiddleware,
    driverOrderController.assignDriver
);

/**
 * @swagger
 * /api/v1/driverorders/driver/orders:
 *   get:
 *     summary: Get orders assigned to the driver
 *     description: >
 *       Fetches paginated active/assigned orders for the authenticated driver.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: deliveryStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Driver orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/driver/orders",
    authMiddleware,
    driverOrderController.getDriverOrders
);

/**
 * @swagger
 * /api/v1/driverorders/driver/history:
 *   get:
 *     summary: Get driver order history
 *     description: >
 *       Fetches paginated completed/historical orders for the authenticated driver.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: fromDate
 *         required: false
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: toDate
 *         required: false
 *         schema: { type: string, format: date }
 *     responses:
 *       200:
 *         description: Driver order history fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/driver/history",
    authMiddleware,
    driverOrderController.getHistory
);

/**
 * @swagger
 * /api/v1/driverorders/driver/stats:
 *   get:
 *     summary: Get driver dashboard stats
 *     description: >
 *       Returns delivery counts and performance stats for the authenticated driver.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Driver dashboard stats fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/driver/stats",
    authMiddleware,
    driverOrderController.getStats
);

/**
 * @swagger
 * /api/v1/driverorders/driver/update-delivery-status/{orderId}:
 *   put:
 *     summary: Update driver delivery status
 *     description: >
 *       Advances the delivery status of a vendor order along the valid delivery state machine.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deliveryStatus]
 *             properties:
 *               driverId: { type: string }
 *               deliveryStatus:
 *                 type: string
 *                 enum: [assigned, delivery_accepted, proceeding_to_store, reached_store, waiting_for_packing, pickup_verification_pending, pickup_verified, picked_up, out_for_delivery, reached_customer, customer_verification_pending, delivered, failed, returned]
 *               remark: { type: string }
 *               currentLocation: { $ref: "#/components/schemas/Coordinates" }
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/driver/update-delivery-status/:orderId",
    authMiddleware,
    driverOrderController.updateDeliveryStatus
);

/**
 * @swagger
 * /api/v1/driverorders/driver/verify-pickup/{orderId}:
 *   put:
 *     summary: Verify vendor pickup with OTP or QR code
 *     description: >
 *       Verifies package pickup from the vendor using `pickupOtp` or `pickupQrCode`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               driverId: { type: string }
 *               pickupOtp: { type: string, example: "123456" }
 *               pickupQrCode: { type: string }
 *     responses:
 *       200:
 *         description: Pickup verified successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/driver/verify-pickup/:orderId",
    authMiddleware,
    driverOrderController.verifyPickup
);

/**
 * @swagger
 * /api/v1/driverorders/driver/verify-customer-delivery/{orderId}:
 *   put:
 *     summary: Verify customer delivery with OTP or signature
 *     description: >
 *       Completes delivery by verifying `deliveryOtp` or `signatureUrl`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               driverId: { type: string }
 *               deliveryOtp: { type: string, example: "654321" }
 *               signatureUrl: { type: string, format: uri }
 *     responses:
 *       200:
 *         description: Delivery completed successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/driver/verify-customer-delivery/:orderId",
    authMiddleware,
    driverOrderController.verifyCustomerDelivery
);

/**
 * Old driver routes.
 *
 * These support your current frontend constants:
 *
 * /driverorders/availabledriverorders
 * /driverorders/takeorder/:orderId
 * /driverorders/assigndriver/:orderId
 * /driverorders/driverorders
 * /driverorders/driverorderhistory
 * /driverorders/stats
 * /driverorders/updatedeliverystatus/:orderId
 */
/**
 * @swagger
 * /api/v1/driverorders/availabledriverorders:
 *   get:
 *     summary: Get available orders for drivers (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/available-orders`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: sellerStatus
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Available delivery orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/availabledriverorders",
    authMiddleware,
    driverOrderController.getAvailableOrders
);

/**
 * @swagger
 * /api/v1/driverorders/takeorder/{orderId}:
 *   put:
 *     summary: Driver accepts an available order (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/take-order/{orderId}`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Delivery accepted successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/takeorder/:orderId",
    authMiddleware,
    driverOrderController.takeOrder
);

/**
 * @swagger
 * /api/v1/driverorders/assigndriver/{orderId}:
 *   put:
 *     summary: Assign a driver to an order (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/assign/{orderId}`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Driver assigned successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/assigndriver/:orderId",
    authMiddleware,
    driverOrderController.assignDriver
);

/**
 * @swagger
 * /api/v1/driverorders/driverorders:
 *   get:
 *     summary: Get driver orders (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/orders`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: deliveryStatus
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Driver orders fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/driverorders",
    authMiddleware,
    driverOrderController.getDriverOrders
);

/**
 * @swagger
 * /api/v1/driverorders/driverorderhistory:
 *   get:
 *     summary: Get driver order history (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/history`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: orderNumber
 *         required: false
 *         schema: { type: string }
 *       - in: query
 *         name: fromDate
 *         required: false
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: toDate
 *         required: false
 *         schema: { type: string, format: date }
 *     responses:
 *       200:
 *         description: Driver order history fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/driverorderhistory",
    authMiddleware,
    driverOrderController.getHistory
);

/**
 * @swagger
 * /api/v1/driverorders/stats:
 *   get:
 *     summary: Get driver dashboard stats (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/stats`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: driverId
 *         required: false
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Driver dashboard stats fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
orderRoutes.get(
    "/stats",
    authMiddleware,
    driverOrderController.getStats
);

/**
 * @swagger
 * /api/v1/driverorders/updatedeliverystatus/{orderId}:
 *   put:
 *     summary: Update driver delivery status (legacy)
 *     description: >
 *       Legacy alias for `/api/v1/driverorders/driver/update-delivery-status/{orderId}`.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deliveryStatus]
 *             properties:
 *               driverId: { type: string }
 *               deliveryStatus:
 *                 type: string
 *                 enum: [assigned, delivery_accepted, proceeding_to_store, reached_store, waiting_for_packing, pickup_verification_pending, pickup_verified, picked_up, out_for_delivery, reached_customer, customer_verification_pending, delivered, failed, returned]
 *               remark: { type: string }
 *               currentLocation: { $ref: "#/components/schemas/Coordinates" }
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.put(
    "/updatedeliverystatus/:orderId",
    authMiddleware,
    driverOrderController.updateDeliveryStatus
);

/**
 * Old OTP route.
 */
/**
 * @swagger
 * /api/v1/vendororder/vendor-pickup-otp/{orderId}:
 *   get:
 *     summary: Get vendor pickup OTP
 *     description: >
 *       Returns the pickup OTP and QR code for a vendor order.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/adminorders`, `/api/v1/driverorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: vendorId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Pickup OTP fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.get(
    "/vendor-pickup-otp/:orderId",
    authMiddleware,
    vendorOrdersController.getVendorPickupOtp
);

/**
 * @swagger
 * /api/v1/driverorders/{orderId}/partial-pickup-reassign:
 *   post:
 *     summary: Partial pickup and reassign shortage items
 *     description: >
 *       Records partial pickup quantities for an order and reassigns short items to a system or custom vendor.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               driverId: { type: string }
 *               remark: { type: string }
 *               items:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [product, pickedQuantity, shortQuantity]
 *                   properties:
 *                     product: { type: string }
 *                     variant: { type: string, nullable: true }
 *                     pickedQuantity: { type: integer, minimum: 0 }
 *                     shortQuantity: { type: integer, minimum: 1 }
 *                     assignmentType: { type: string, enum: [system, custom] }
 *                     vendorType: { type: string, enum: [system, custom] }
 *                     newVendor: { type: string }
 *                     newProduct: { type: string, nullable: true }
 *                     newVariant: { type: string, nullable: true }
 *                     procurementPrice: { type: number, nullable: true }
 *                     customVendor:
 *                       type: object
 *                       properties:
 *                         externalVendorId: { type: string }
 *                         name: { type: string }
 *                         phone: { type: string }
 *                         address: { type: string }
 *                         latitude: { type: number, nullable: true }
 *                         longitude: { type: number, nullable: true }
 *                         notes: { type: string }
 *     responses:
 *       200:
 *         description: Shortage reassigned successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.post(
    "/:orderId/partial-pickup-reassign",
    authMiddleware,
    driverOrderController.partialPickupAndReassign
);

/**
 * @swagger
 * /api/v1/driverorders/reassignvendors/{orderId}:
 *   post:
 *     summary: Find candidate vendors for shortage reassignment
 *     description: >
 *       Returns eligible nearby vendors that can fulfill a short-picked product/variant quantity.
 *       Also mounted under `/api/v1/customerorder`, `/api/v1/vendororder`, `/api/v1/adminorders`.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [product, shortQuantity]
 *             properties:
 *               driverId: { type: string }
 *               product: { type: string }
 *               variant: { type: string, nullable: true }
 *               shortQuantity: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: Reassign vendor list fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
orderRoutes.post(
    "/reassignvendors/:orderId",
    authMiddleware,
    driverOrderController.getReassignVendors
);


export default orderRoutes;