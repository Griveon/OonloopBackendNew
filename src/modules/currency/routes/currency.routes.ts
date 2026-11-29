import { Router } from "express";
import { CurrencyController } from "../controllers/currency.controller.js";
import { createCurrencySchema, updateCurrencySchema } from "../validations/currency.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const router = Router();
const controller = new CurrencyController();

/**
 * @swagger
 * /api/v1/currency/create:
 *   post:
 *     summary: Create a new currency
 *     tags: [Currency]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *               - symbol
 *               - name
 *             properties:
 *               code:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 10
 *                 pattern: "^[A-Z]{2,5}$"
 *                 example: INR
 *               symbol:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 5
 *                 example: ₹
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *                 example: Indian Rupee
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Currency created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createCurrencySchema),
    controller.createCurrency
);

/**
 * @swagger
 * /api/v1/currency/getall:
 *   get:
 *     summary: Get all currencies
 *     tags: [Currency]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Currencies fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
router.get(
    "/getall",
    authMiddleware,
    controller.getAllCurrencies
);

/**
 * @swagger
 * /api/v1/currency/getall/q:
 *   get:
 *     summary: Get all currencies with pagination and search
 *     tags: [Currency]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Currencies fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
router.get(
    "/getall/q",
    authMiddleware,
    controller.getAllCurrenciesWithQuery
);

/**
 * @swagger
 * /api/v1/currency/get/{id}:
 *   get:
 *     summary: Get currency by ID
 *     tags: [Currency]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Currency fetched successfully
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
router.get(
    "/get/:id",
    authMiddleware,
    controller.getCurrencyById
);

/**
 * @swagger
 * /api/v1/currency/update/{id}:
 *   put:
 *     summary: Update a currency
 *     tags: [Currency]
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
 *               code:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 10
 *                 pattern: "^[A-Z]{2,5}$"
 *               symbol:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 5
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Currency updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.put(
    "/update/:id",
    authMiddleware,
    validateUsingZOD(updateCurrencySchema),
    controller.updateCurrency
);

/**
 * @swagger
 * /api/v1/currency/deactivate/{id}:
 *   put:
 *     summary: Deactivate a currency
 *     tags: [Currency]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Currency deactivated successfully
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
router.put(
    "/deactivate/:id",
    authMiddleware,
    controller.deactivateCurrency
);

/**
 * @swagger
 * /api/v1/currency/activate/{id}:
 *   put:
 *     summary: Activate a currency
 *     tags: [Currency]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Currency activated successfully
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
router.put(
    "/activate/:id",
    authMiddleware,
    controller.activateCurrency
);

export default router;