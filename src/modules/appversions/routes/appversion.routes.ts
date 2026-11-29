import { Router } from "express";
// import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { AppVersionController } from "../controller/appversion.controller.js";
import { createOrUpdateAppVersionSchema } from "../validations/appversion.validation.js";

const appVersionRoutes = Router();
const controller = new AppVersionController();

/**
 * @swagger
 * /api/v1/appversion/check:
 *   get:
 *     summary: Check app version compatibility and update requirements (also mounted at /app-version/check)
 *     tags: [App Versions]
 *     parameters:
 *       - in: query
 *         name: platform
 *         required: true
 *         schema:
 *           type: string
 *           enum: [android, ios]
 *       - in: query
 *         name: version
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: buildNumber
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 1
 *     responses:
 *       200:
 *         description: App version checked successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
appVersionRoutes.get("/check", controller.checkVersion);

/**
 * @swagger
 * /api/v1/appversion/{platform}:
 *   put:
 *     summary: Create or update app version configuration for a platform (also mounted at /app-version/{platform})
 *     tags: [App Versions]
 *     parameters:
 *       - in: path
 *         name: platform
 *         required: true
 *         schema:
 *           type: string
 *           enum: [android, ios]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [latestVersion, latestBuildNumber, minimumSupportedVersion, minimumSupportedBuildNumber]
 *             properties:
 *               latestVersion:
 *                 type: string
 *               latestBuildNumber:
 *                 type: integer
 *                 minimum: 1
 *               minimumSupportedVersion:
 *                 type: string
 *               minimumSupportedBuildNumber:
 *                 type: integer
 *                 minimum: 1
 *               forceUpdate:
 *                 type: boolean
 *                 default: false
 *               storeUrl:
 *                 type: string
 *               message:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *                 default: true
 *               maintenanceMode:
 *                 type: boolean
 *               recommendedUpdate:
 *                 type: boolean
 *               rolloutPercentage:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 100
 *               deprecatedBuilds:
 *                 type: array
 *                 items:
 *                   type: integer
 *     responses:
 *       200:
 *         description: App version configuration saved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 */
appVersionRoutes.put(
    "/:platform",
    // authMiddleware,
    validateUsingZOD(createOrUpdateAppVersionSchema),
    controller.upsertPlatformConfig
);

/**
 * @swagger
 * /api/v1/appversion/{platform}:
 *   get:
 *     summary: Get app version configuration for a platform (also mounted at /app-version/{platform})
 *     tags: [App Versions]
 *     parameters:
 *       - in: path
 *         name: platform
 *         required: true
 *         schema:
 *           type: string
 *           enum: [android, ios]
 *     responses:
 *       200:
 *         description: App version configuration fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
appVersionRoutes.get(
    "/:platform",
    // authMiddleware,
    controller.getConfigByPlatform
);

/**
 * @swagger
 * /api/v1/appversion:
 *   get:
 *     summary: Get all platform app version configurations (also mounted at /app-version)
 *     tags: [App Versions]
 *     responses:
 *       200:
 *         description: App version configurations fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
appVersionRoutes.get(
    "/",
    // authMiddleware,
    controller.getAllConfigs
);

/**
 * @swagger
 * /api/v1/appversion/{platform}:
 *   delete:
 *     summary: Delete app version configuration for a platform (also mounted at /app-version/{platform})
 *     tags: [App Versions]
 *     parameters:
 *       - in: path
 *         name: platform
 *         required: true
 *         schema:
 *           type: string
 *           enum: [android, ios]
 *     responses:
 *       200:
 *         description: App version configuration deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
appVersionRoutes.delete(
    "/:platform",
    // authMiddleware,
    controller.deleteConfigByPlatform
);

export default appVersionRoutes;