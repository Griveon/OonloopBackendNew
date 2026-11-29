import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { CartController } from "../controllers/cart.controller.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { addToCartSchema, updateCartQuantitySchema } from "../validations/cart.validation.js";

const cartRoutes = Router();
const controller = new CartController();

/**
 * @swagger
 * /api/v1/cart/me:
 *   get:
 *     summary: Get current user's cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cart fetched successfully
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
cartRoutes.get("/me", authMiddleware, controller.getCart);

/**
 * @swagger
 * /api/v1/cart/add:
 *   post:
 *     summary: Add item to cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId]
 *             properties:
 *               productId: { type: string, pattern: "^[a-fA-F0-9]{24}$", example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *               variantId: { type: string, nullable: true, pattern: "^[a-fA-F0-9]{24}$", example: "665f1a2b3c4d5e6f7a8b9c0e" }
 *               quantity: { type: integer, minimum: 1, default: 1 }
 *     responses:
 *       200:
 *         description: Item added to cart
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
cartRoutes.post("/add", authMiddleware, validateUsingZOD(addToCartSchema), controller.addToCart);

/**
 * @swagger
 * /api/v1/cart/item/{itemId}:
 *   put:
 *     summary: Update cart item quantity
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0f" }
 *         description: Cart item subdocument ObjectId
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity]
 *             properties:
 *               quantity: { type: integer, minimum: 1, example: 2 }
 *     responses:
 *       200:
 *         description: Cart updated
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/ValidationError"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
cartRoutes.put("/item/:itemId", authMiddleware, validateUsingZOD(updateCartQuantitySchema), controller.updateQuantity);

/**
 * @swagger
 * /api/v1/cart/item/{itemId}:
 *   delete:
 *     summary: Remove item from cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0f" }
 *         description: Cart item subdocument ObjectId
 *     responses:
 *       200:
 *         description: Item removed
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
cartRoutes.delete("/item/:itemId", authMiddleware, controller.removeItem);

/**
 * @swagger
 * /api/v1/cart/clear:
 *   delete:
 *     summary: Clear all items from cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cart cleared
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
cartRoutes.delete("/clear", authMiddleware, controller.clearCart);

export default cartRoutes;
