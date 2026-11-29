import { Router } from "express";
import { WorkspacePermissionController } from "../controllers/workspacepermission.controller.js";
import { createWorkspacePermissionSchema, updateWorkspacePermissionSchema } from "../validations/workspacepermission.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const workspacePermissionRoutes = Router();
const controller = new WorkspacePermissionController();

/**
 * @swagger
 * /api/v1/workspacepermissions/create:
 *   post:
 *     summary: Create a new workspace permission
 *     description: Also mounted under alias `/api/v1/workspaceroles/create`.
 *     tags: [Workspace Permissions]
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
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: manage_products
 *               description:
 *                 type: string
 *                 maxLength: 255
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Workspace permission created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
workspacePermissionRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createWorkspacePermissionSchema),
    controller.createPermission
);

/**
 * @swagger
 * /api/v1/workspacepermissions/get/{id}:
 *   get:
 *     summary: Get workspace permission by ID
 *     description: Also mounted under alias `/api/v1/workspaceroles/get/{id}`.
 *     tags: [Workspace Permissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace permission fetched successfully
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
workspacePermissionRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getPermissionById
);

/**
 * @swagger
 * /api/v1/workspacepermissions/getall:
 *   get:
 *     summary: Get all workspace permissions with pagination and search
 *     description: Also mounted under alias `/api/v1/workspaceroles/getall`.
 *     tags: [Workspace Permissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Workspace permissions fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
workspacePermissionRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAllPermissions
);

/**
 * @swagger
 * /api/v1/workspacepermissions/update/{id}:
 *   put:
 *     summary: Update a workspace permission
 *     description: Also mounted under alias `/api/v1/workspaceroles/update/{id}`.
 *     tags: [Workspace Permissions]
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
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Workspace permission updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
workspacePermissionRoutes.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateWorkspacePermissionSchema),
    controller.updatePermission
);

/**
 * @swagger
 * /api/v1/workspacepermissions/delete/{id}:
 *   delete:
 *     summary: Delete a workspace permission
 *     description: Also mounted under alias `/api/v1/workspaceroles/delete/{id}`.
 *     tags: [Workspace Permissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace permission deleted successfully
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
workspacePermissionRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.deletePermission
);

/**
 * @swagger
 * /api/v1/workspacepermissions/deactivate/{id}:
 *   put:
 *     summary: Deactivate a workspace permission
 *     description: Also mounted under alias `/api/v1/workspaceroles/deactivate/{id}`.
 *     tags: [Workspace Permissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace permission deactivated successfully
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
workspacePermissionRoutes.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivatePermission
);

/**
 * @swagger
 * /api/v1/workspacepermissions/activate/{id}:
 *   put:
 *     summary: Activate a workspace permission
 *     description: Also mounted under alias `/api/v1/workspaceroles/activate/{id}`.
 *     tags: [Workspace Permissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Workspace permission activated successfully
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
workspacePermissionRoutes.put(
    "/activate/:id",
    authMiddleware,
    controller.activatePermission
);

export default workspacePermissionRoutes;