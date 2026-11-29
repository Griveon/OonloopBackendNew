import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { ManualDeliveryDriverController } from "../controllers/manualdelivery-driver.controller.js";
import {
    driverStatusUpdateSchema,
    driverRejectSchema,
} from "../validations/manualdelivery.validation.js";

const manualDeliveryDriverRoutes = Router();
const controller = new ManualDeliveryDriverController();

/**
 * Driver endpoints for Manual Deliveries
 *
 * Supported base mounts:
 * - /driver/manual-deliveries
 * - /manual-deliveries/driver
 * - /driverorders/manual-deliveries
 *
 * Static routes MUST be declared before parameter routes (/:id)
 * to avoid route shadowing.
 */

// 1. Available deliveries to take (pool of unassigned deliveries in CREATED status)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/available:
 *   get:
 *     summary: List available manual deliveries for drivers to take (also mounted at /api/v1/driverorders/manual-deliveries and /api/v1/manual-deliveries/driver)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: city
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: deliveryNumber
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: startDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Available manual deliveries fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
manualDeliveryDriverRoutes.get(
    "/available",
    authMiddleware,
    controller.getAvailableDeliveries
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/available-orders:
 *   get:
 *     summary: List available manual deliveries (alias for /available)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: city
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: deliveryNumber
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: startDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Available manual deliveries fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/available-orders",
    authMiddleware,
    controller.getAvailableDeliveries
);

// 2. Active / Assigned deliveries for the authenticated driver
/**
 * @swagger
 * /api/v1/driver/manual-deliveries:
 *   get:
 *     summary: List manual deliveries assigned to the authenticated driver
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [CREATED, ASSIGNED, ACCEPTED, PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, CANCELLED, FAILED]
 *     responses:
 *       200:
 *         description: Driver manual deliveries fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/",
    authMiddleware,
    controller.getMyDeliveries
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/orders:
 *   get:
 *     summary: List manual deliveries assigned to the authenticated driver (alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Driver manual deliveries fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/orders",
    authMiddleware,
    controller.getMyDeliveries
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/my-deliveries:
 *   get:
 *     summary: List manual deliveries assigned to the authenticated driver (alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Driver manual deliveries fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/my-deliveries",
    authMiddleware,
    controller.getMyDeliveries
);

// 3. Past completed / terminal delivery history
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/history:
 *   get:
 *     summary: List past completed or terminal manual deliveries for the driver
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [DELIVERED, CANCELLED, FAILED]
 *       - in: query
 *         name: startDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Driver manual delivery history fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/history",
    authMiddleware,
    controller.getHistory
);

// 4. Performance stats for the authenticated driver
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/stats:
 *   get:
 *     summary: Get manual delivery performance statistics for the authenticated driver
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Driver manual delivery stats fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/stats",
    authMiddleware,
    controller.getStats
);

// 5. Driver takes an available delivery (prefix-style aliases matching vendor orders)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/take-order/{orderId}:
 *   put:
 *     summary: Take and accept an available manual delivery (prefix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   post:
 *     summary: Take and accept an available manual delivery (prefix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.put(
    "/take-order/:orderId",
    authMiddleware,
    controller.takeOrder
);
manualDeliveryDriverRoutes.post(
    "/take-order/:orderId",
    authMiddleware,
    controller.takeOrder
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/takeorder/{orderId}:
 *   put:
 *     summary: Take and accept an available manual delivery (compact prefix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   post:
 *     summary: Take and accept an available manual delivery (compact prefix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.put(
    "/takeorder/:orderId",
    authMiddleware,
    controller.takeOrder
);
manualDeliveryDriverRoutes.post(
    "/takeorder/:orderId",
    authMiddleware,
    controller.takeOrder
);

// 6. Driver updates delivery status (prefix-style alias matching vendor orders)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/update-delivery-status/{orderId}:
 *   put:
 *     summary: Update manual delivery milestone status (prefix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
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
 *                 enum: [PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED]
 *               remark:
 *                 type: string
 *                 maxLength: 500
 *               failureReason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.put(
    "/update-delivery-status/:orderId",
    authMiddleware,
    validateUsingZOD(driverStatusUpdateSchema),
    controller.updateStatus
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/updatedeliverystatus/{orderId}:
 *   put:
 *     summary: Update manual delivery milestone status (compact prefix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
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
 *                 enum: [PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED]
 *               remark:
 *                 type: string
 *                 maxLength: 500
 *               failureReason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.put(
    "/updatedeliverystatus/:orderId",
    authMiddleware,
    validateUsingZOD(driverStatusUpdateSchema),
    controller.updateStatus
);

// 7. Parameterized routes by delivery ID
// Driver takes an available delivery (postfix-style)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}/take:
 *   post:
 *     summary: Take and accept an available manual delivery
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   put:
 *     summary: Take and accept an available manual delivery
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.post(
    "/:id/take",
    authMiddleware,
    controller.takeOrder
);
manualDeliveryDriverRoutes.put(
    "/:id/take",
    authMiddleware,
    controller.takeOrder
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}/take-order:
 *   post:
 *     summary: Take and accept an available manual delivery (postfix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   put:
 *     summary: Take and accept an available manual delivery (postfix alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery taken and accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.post(
    "/:id/take-order",
    authMiddleware,
    controller.takeOrder
);
manualDeliveryDriverRoutes.put(
    "/:id/take-order",
    authMiddleware,
    controller.takeOrder
);

// Driver accepts assignment
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}/accept:
 *   post:
 *     summary: Accept an assigned manual delivery
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery assignment accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   put:
 *     summary: Accept an assigned manual delivery
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery assignment accepted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.post(
    "/:id/accept",
    authMiddleware,
    controller.accept
);
manualDeliveryDriverRoutes.put(
    "/:id/accept",
    authMiddleware,
    controller.accept
);

// Driver rejects assignment (resets to CREATED for reassignment)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}/reject:
 *   post:
 *     summary: Reject an assigned manual delivery (returns it to the available pool)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery assignment rejected and returned to available pool
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   put:
 *     summary: Reject an assigned manual delivery (returns it to the available pool)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery assignment rejected and returned to available pool
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.post(
    "/:id/reject",
    authMiddleware,
    validateUsingZOD(driverRejectSchema),
    controller.reject
);
manualDeliveryDriverRoutes.put(
    "/:id/reject",
    authMiddleware,
    validateUsingZOD(driverRejectSchema),
    controller.reject
);

// Driver updates delivery milestone status (PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}/status:
 *   patch:
 *     summary: Update manual delivery milestone status
 *     tags: [Manual Delivery Driver]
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
 *                 enum: [PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED]
 *               remark:
 *                 type: string
 *                 maxLength: 500
 *               failureReason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *   put:
 *     summary: Update manual delivery milestone status
 *     tags: [Manual Delivery Driver]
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
 *                 enum: [PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED]
 *               remark:
 *                 type: string
 *                 maxLength: 500
 *               failureReason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.patch(
    "/:id/status",
    authMiddleware,
    validateUsingZOD(driverStatusUpdateSchema),
    controller.updateStatus
);
manualDeliveryDriverRoutes.put(
    "/:id/status",
    authMiddleware,
    validateUsingZOD(driverStatusUpdateSchema),
    controller.updateStatus
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}/update-delivery-status:
 *   put:
 *     summary: Update manual delivery milestone status (postfix alias)
 *     tags: [Manual Delivery Driver]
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
 *                 enum: [PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED]
 *               remark:
 *                 type: string
 *                 maxLength: 500
 *               failureReason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.put(
    "/:id/update-delivery-status",
    authMiddleware,
    validateUsingZOD(driverStatusUpdateSchema),
    controller.updateStatus
);

// Get single delivery details (accessible for assigned driver OR available orders for any active driver)
/**
 * @swagger
 * /api/v1/driver/manual-deliveries/{id}:
 *   get:
 *     summary: Get single manual delivery details for the authenticated driver
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Assigned manual delivery details fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/:id",
    authMiddleware,
    controller.getById
);

/**
 * @swagger
 * /api/v1/driver/manual-deliveries/details/{id}:
 *   get:
 *     summary: Get single manual delivery details for the authenticated driver (alias)
 *     tags: [Manual Delivery Driver]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Assigned manual delivery details fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryDriverRoutes.get(
    "/details/:id",
    authMiddleware,
    controller.getById
);

export default manualDeliveryDriverRoutes;
