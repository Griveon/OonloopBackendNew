import { Router } from "express";
import { createWorkspaceSchema, updateWorkspaceSchema } from "../validations/workspace.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { WorkspaceController } from "../controllers/workspace.controller.js";

const workspaceRoutes = Router();
const controller = new WorkspaceController();

/**
 * @swagger
 * /api/v1/workspaces/create:
 *   post:
 *     summary: Create a new workspace
 *     tags: [Workspaces]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - owner
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: Acme Store
 *               key:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *                 example: acme_store
 *               description:
 *                 type: string
 *                 maxLength: 255
 *               owner:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Workspace created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
workspaceRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createWorkspaceSchema),
    controller.createWorkspace
);

/**
 * @swagger
 * /api/v1/workspaces/get/{id}:
 *   get:
 *     summary: Get workspace by ID
 *     tags: [Workspaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace fetched successfully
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
workspaceRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getWorkspaceById
);

/**
 * @swagger
 * /api/v1/workspaces/getall:
 *   get:
 *     summary: Get all workspaces with pagination and search
 *     tags: [Workspaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Workspaces fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
workspaceRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAllWorkspaces
);

/**
 * @swagger
 * /api/v1/workspaces/update/{id}:
 *   put:
 *     summary: Update a workspace
 *     tags: [Workspaces]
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
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               description:
 *                 type: string
 *                 maxLength: 255
 *               owner:
 *                 type: string
 *                 minLength: 24
 *                 maxLength: 24
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Workspace updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
workspaceRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateWorkspaceSchema),
    controller.updateWorkspace
);

/**
 * @swagger
 * /api/v1/workspaces/delete/{id}:
 *   delete:
 *     summary: Delete a workspace
 *     tags: [Workspaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace deleted successfully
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
workspaceRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.deleteWorkspace
);

/**
 * @swagger
 * /api/v1/workspaces/deactivate/{id}:
 *   put:
 *     summary: Deactivate a workspace
 *     tags: [Workspaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace deactivated successfully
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
workspaceRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivateWorkspace
);

/**
 * @swagger
 * /api/v1/workspaces/activate/{id}:
 *   put:
 *     summary: Activate a workspace
 *     tags: [Workspaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace activated successfully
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
workspaceRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activateWorkspace
);

export default workspaceRoutes;