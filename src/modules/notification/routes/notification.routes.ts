import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { NotificationController } from "../controllers/notification.controller.js";

const notificationRoutes = Router();

const controller = new NotificationController();

/**
 * @swagger
 * /api/v1/notifications/send:
 *   post:
 *     summary: Create and send a broadcast or targeted push notification
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, paragraph, targetType]
 *             properties:
 *               title:
 *                 type: string
 *               paragraph:
 *                 type: string
 *               targetType:
 *                 type: string
 *                 enum: [all, users, role]
 *               userIds:
 *                 type: array
 *                 items:
 *                   type: string
 *               role:
 *                 type: string
 *                 description: Required when targetType is role
 *               imageUrl:
 *                 type: string
 *               data:
 *                 type: object
 *                 additionalProperties: true
 *     responses:
 *       200:
 *         description: Notification processed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
notificationRoutes.post(
    "/send",
    authMiddleware,
    controller.createAndSendNotification
);

/**
 * @swagger
 * /api/v1/notifications/get:
 *   get:
 *     summary: Get notifications with pagination and filters
 *     tags: [Notifications]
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
 *           enum: [draft, sent, failed]
 *       - in: query
 *         name: targetType
 *         required: false
 *         schema:
 *           type: string
 *           enum: [all, users, role]
 *     responses:
 *       200:
 *         description: Notifications fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
notificationRoutes.get(
    "/get",
    authMiddleware,
    controller.getNotifications
);

/**
 * @swagger
 * /api/v1/notifications/get/{id}:
 *   get:
 *     summary: Get a notification by ID
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Notification fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
notificationRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getNotificationById
);

export default notificationRoutes;