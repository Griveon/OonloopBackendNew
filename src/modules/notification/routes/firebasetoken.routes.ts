import { Router } from "express";
import { FirebaseTokenController } from "../controllers/firebasetoken.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

const firebaseTokenRoutes = Router();

const controller = new FirebaseTokenController();

/**
 * @swagger
 * /api/v1/firebasetokens/save:
 *   post:
 *     summary: Save or update a Firebase device token for the authenticated user (also mounted at /api/v1/testnotifications/save)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, platform]
 *             properties:
 *               token:
 *                 type: string
 *               platform:
 *                 type: string
 *                 enum: [android, ios, web]
 *               deviceId:
 *                 type: string
 *               deviceName:
 *                 type: string
 *               appVersion:
 *                 type: string
 *     responses:
 *       200:
 *         description: Firebase token saved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.post(
    "/save",
    authMiddleware,
    controller.saveToken
);

/**
 * @swagger
 * /api/v1/firebasetokens/my-tokens:
 *   get:
 *     summary: Get all Firebase tokens for the authenticated user (also mounted at /api/v1/testnotifications/my-tokens)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Firebase tokens fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
firebaseTokenRoutes.get(
    "/my-tokens",
    authMiddleware,
    controller.getMyTokens
);

/**
 * @swagger
 * /api/v1/firebasetokens/remove:
 *   delete:
 *     summary: Remove a Firebase token for the authenticated user (also mounted at /api/v1/testnotifications/remove)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Firebase token removed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.delete(
    "/remove",
    authMiddleware,
    controller.removeToken
);

/**
 * @swagger
 * /api/v1/firebasetokens/deactivate:
 *   put:
 *     summary: Deactivate a Firebase token for the authenticated user (also mounted at /api/v1/testnotifications/deactivate)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Firebase token deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.put(
    "/deactivate",
    authMiddleware,
    controller.deactivateToken
);

/**
 * @swagger
 * /api/v1/firebasetokens/logout-all-devices:
 *   put:
 *     summary: Deactivate all Firebase tokens for the authenticated user (also mounted at /api/v1/testnotifications/logout-all-devices)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All Firebase tokens deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.put(
    "/logout-all-devices",
    authMiddleware,
    controller.logoutFromAllDevices
);

/**
 * @swagger
 * /api/v1/firebasetokens/test:
 *   post:
 *     summary: Send a test push notification to the authenticated user (also mounted at /api/v1/testnotifications/test)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               body:
 *                 type: string
 *               data:
 *                 type: object
 *                 additionalProperties: true
 *     responses:
 *       200:
 *         description: Test notification processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.post(
    "/test",
    authMiddleware,
    controller.sendTestNotification
);

/**
 * @swagger
 * /api/v1/firebasetokens/test-sound:
 *   post:
 *     summary: Send a test push notification with custom sound/channel (also mounted at /api/v1/testnotifications/test-sound)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               token:
 *                 type: string
 *               sound:
 *                 type: string
 *               channelId:
 *                 type: string
 *               apnsSound:
 *                 type: string
 *               title:
 *                 type: string
 *               body:
 *                 type: string
 *     responses:
 *       200:
 *         description: Test sound notification processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.post(
    "/test-sound",
    authMiddleware,
    controller.sendTestSoundNotification
);

/**
 * @swagger
 * /api/v1/firebasetokens/send-to-user:
 *   post:
 *     summary: Send a push notification to a specific user (also mounted at /api/v1/testnotifications/send-to-user)
 *     tags: [Firebase Tokens]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, title, body]
 *             properties:
 *               userId:
 *                 type: string
 *               title:
 *                 type: string
 *               body:
 *                 type: string
 *               data:
 *                 type: object
 *                 additionalProperties: true
 *     responses:
 *       200:
 *         description: Notification sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
firebaseTokenRoutes.post(
    "/send-to-user",
    authMiddleware,
    controller.sendNotificationToUser
);

export default firebaseTokenRoutes;