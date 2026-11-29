import { Router } from "express";
import { UserPreferenceController } from "../controller/userpreference.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";

const userPreferenceRoutes = Router();
const userPreferenceController = new UserPreferenceController();

/**
 * @swagger
 * tags:
 *   name: User Preference
 *   description: User preferences and notification sound settings
 */

userPreferenceRoutes.use(authMiddleware);

/**
 * @swagger
 * /api/v1/userpreference/get:
 *   get:
 *     summary: Get all preferences for the authenticated user
 *     tags: [User Preference]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Preferences fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userPreferenceRoutes.get(
    "/get",
    userPreferenceController.getPreferences
);

/**
 * @swagger
 * /api/v1/userpreference/sounds:
 *   get:
 *     summary: Get available order notification sounds
 *     tags: [User Preference]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Available notification sounds fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userPreferenceRoutes.get(
    "/sounds",
    userPreferenceController.getNotificationSounds
);

/**
 * @swagger
 * /api/v1/userpreference/test-sound:
 *   post:
 *     summary: Send a test push notification with custom notification sound
 *     tags: [User Preference]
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
 *                 description: Optional FCM device token
 *               sound:
 *                 type: string
 *                 example: order_alert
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
userPreferenceRoutes.post(
    "/test-sound",
    userPreferenceController.sendTestSoundNotification
);

/**
 * @swagger
 * /api/v1/userpreference/set:
 *   post:
 *     summary: Set a single user preference key/value pair
 *     tags: [User Preference]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [key, value]
 *             properties:
 *               key:
 *                 type: string
 *                 enum:
 *                   - theme
 *                   - lastSelectedWorkspace
 *                   - lastSelectedBoard
 *                   - isSidebarCollapsed
 *                   - language
 *                   - timezone
 *                   - notifications.email
 *                   - notifications.push
 *                   - dashboard.view
 *                   - isVendorWantsOrderNotifications
 *                   - vendorOrderNotificationSound
 *                   - isDriverWantsOrderNotifications
 *                   - driverOrderNotificationSound
 *                 example: theme
 *               value:
 *                 description: Value matching the preference type (string, boolean, or ObjectId/null)
 *                 example: dark
 *     responses:
 *       200:
 *         description: Preference updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userPreferenceRoutes.post(
    "/set",
    userPreferenceController.setPreference
);

/**
 * @swagger
 * /api/v1/userpreference/set-multiple:
 *   post:
 *     summary: Set multiple user preferences at once
 *     tags: [User Preference]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *             example:
 *               theme: dark
 *               language: en
 *               isSidebarCollapsed: true
 *     responses:
 *       200:
 *         description: Preferences updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userPreferenceRoutes.post(
    "/set-multiple",
    userPreferenceController.setPreferences
);

/**
 * @swagger
 * /api/v1/userpreference/reset:
 *   post:
 *     summary: Reset all user preferences to default values
 *     tags: [User Preference]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Preferences reset
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userPreferenceRoutes.post(
    "/reset",
    userPreferenceController.resetPreferences
);

export default userPreferenceRoutes;