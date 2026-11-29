import { Router } from "express";
import { WorkspaceSubscriptionController } from "../controllers/workspacesubscription.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { createWorkspaceSubscriptionSchema } from "../validations/workspacesubscription.validation.js";
import { z } from "zod";

const workspaceSubscriptionRoutes = Router();
const controller = new WorkspaceSubscriptionController();

const changePlanSchema = z.object({
    plan: z.string().length(24, "Invalid plan ID"),
});


/**
 * @swagger
 * /api/v1/workspacessubscription/create:
 *   post:
 *     summary: Create a workspace subscription
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - workspace
 *               - plan
 *             properties:
 *               workspace:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               plan:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0e
 *               status:
 *                 type: string
 *                 enum: [active, cancelled, expired, pending]
 *                 default: active
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               autoRenew:
 *                 type: boolean
 *                 default: true
 *               paymentId:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Subscription created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
workspaceSubscriptionRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createWorkspaceSubscriptionSchema),
    controller.createSubscription
);

/**
 * @swagger
 * /api/v1/workspacessubscription/active/{id}:
 *   get:
 *     summary: Get active subscription for a workspace
 *     description: Note - Route param is `:id`, while the controller reads `req.params.workspaceId`.
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Active subscription fetched successfully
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
workspaceSubscriptionRoutes.get(
    "/active/:id",
    authMiddleware,
    controller.getActiveSubscription
);

/**
 * @swagger
 * /api/v1/workspacessubscription/change-plan/{id}:
 *   put:
 *     summary: Change workspace subscription plan
 *     description: Note - Route param is `:id`, while the controller reads `req.params.workspaceId`.
 *     tags: [Workspace Subscriptions]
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
 *               - plan
 *             properties:
 *               plan:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0e
 *     responses:
 *       200:
 *         description: Plan updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
workspaceSubscriptionRoutes.put(
    "/change-plan/:id",
    authMiddleware,
    validateUsingZOD(changePlanSchema),
    controller.changePlan
);

/**
 * @swagger
 * /api/v1/workspacessubscription/cancel/{id}:
 *   put:
 *     summary: Cancel a workspace subscription
 *     description: Note - Route param is `:id`, while the controller reads `req.params.workspaceId`.
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Subscription cancelled successfully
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
workspaceSubscriptionRoutes.put(
    "/cancel/:id",
    authMiddleware,
    controller.cancelSubscription
);

/**
 * @swagger
 * /api/v1/workspacessubscription/activate/{id}:
 *   put:
 *     summary: Activate a workspace subscription
 *     description: Note - Route param is `:id`, while the controller reads `req.params.subscriptionId`.
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Subscription activated successfully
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
workspaceSubscriptionRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activateSubscription
);

/**
 * @swagger
 * /api/v1/workspacessubscription/get/{id}:
 *   get:
 *     summary: Get workspace subscription by ID
 *     description: Note - Route param is `:id`, while the controller reads `req.params.subscriptionId`.
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Subscription fetched successfully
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
workspaceSubscriptionRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getSubscriptionById
);

/**
 * @swagger
 * /api/v1/workspacessubscription/getall:
 *   get:
 *     summary: Get all workspace subscriptions with pagination and search
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Subscriptions fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
workspaceSubscriptionRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAllSubscriptions
);

/**
 * @swagger
 * /api/v1/workspacessubscription/delete/{id}:
 *   delete:
 *     summary: Delete a workspace subscription
 *     description: Note - Route param is `:id`, while the controller reads `req.params.subscriptionId`.
 *     tags: [Workspace Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Subscription deleted successfully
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
workspaceSubscriptionRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.deleteSubscription
);

export default workspaceSubscriptionRoutes;