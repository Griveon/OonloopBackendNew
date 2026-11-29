import { Router } from "express";
import { UnitController } from "../controllers/unit.controller.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { createUnitSchema, updateUnitSchema } from "../validations/unit.validation.js";

const unitRoutes = Router();
const controller = new UnitController();

/**
 * @swagger
 * /api/v1/unit/create:
 *   post:
 *     summary: Create a unit
 *     tags: [Units]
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
 *               - shortName
 *               - symbol
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 example: Kilogram
 *               shortName:
 *                 type: string
 *                 minLength: 1
 *                 example: kg
 *               unitValue:
 *                 type: number
 *                 minimum: 0
 *                 example: 1000
 *               symbol:
 *                 type: string
 *                 minLength: 1
 *                 example: kg
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Unit created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/ValidationError"
 */
unitRoutes.post("/create", authMiddleware, validateUsingZOD(createUnitSchema), controller.create);

/**
 * @swagger
 * /api/v1/unit/createbulk:
 *   post:
 *     summary: Bulk create units
 *     tags: [Units]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - name
 *                 - shortName
 *                 - symbol
 *               properties:
 *                 name:
 *                   type: string
 *                 shortName:
 *                   type: string
 *                 unitValue:
 *                   type: number
 *                   minimum: 0
 *                 symbol:
 *                   type: string
 *                 description:
 *                   type: string
 *     responses:
 *       201:
 *         description: Units created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
unitRoutes.post("/createbulk",  controller.createBulk);

/**
 * @swagger
 * /api/v1/unit/getall:
 *   get:
 *     summary: Get all units
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Units fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
unitRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/unit/get/{id}:
 *   get:
 *     summary: Get a unit by ID
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Unit fetched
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
unitRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/unit/update/{id}:
 *   put:
 *     summary: Update a unit
 *     tags: [Units]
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
 *               shortName:
 *                 type: string
 *                 minLength: 1
 *               unitValue:
 *                 type: number
 *                 minimum: 0
 *               symbol:
 *                 type: string
 *                 minLength: 1
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Unit updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       422:
 *         $ref: "#/components/responses/ValidationError"
 */
unitRoutes.put("/update/:id", authMiddleware, validateUsingZOD(updateUnitSchema), controller.update);

/**
 * @swagger
 * /api/v1/unit/delete/{id}:
 *   delete:
 *     summary: Delete a unit
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Unit deleted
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
unitRoutes.delete("/delete/:id", authMiddleware, controller.delete);

/**
 * @swagger
 * /api/v1/unit/activate/{id}:
 *   put:
 *     summary: Activate a unit
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Unit activated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
unitRoutes.put("/activate/:id", authMiddleware, controller.activate);

/**
 * @swagger
 * /api/v1/unit/deactivate/{id}:
 *   put:
 *     summary: Deactivate a unit
 *     tags: [Units]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Unit deactivated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
unitRoutes.put("/deactivate/:id", authMiddleware, controller.deactivate);

export default unitRoutes;