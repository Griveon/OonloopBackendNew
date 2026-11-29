import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { WishlistController } from "../controllers/wishlist.controller.js";

const wishlistRoutes = Router();
const controller = new WishlistController();

/**
 * @swagger
 * /api/v1/wishlist/me:
 *   get:
 *     summary: Get current user's wishlist
 *     tags: [Wishlist]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wishlist fetched
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
wishlistRoutes.get("/me", authMiddleware, controller.getWishlist);

/**
 * @swagger
 * /api/v1/wishlist/add:
 *   post:
 *     summary: Add product to wishlist
 *     tags: [Wishlist]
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
 *               productId: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0d" }
 *               variantId: { type: string, nullable: true, example: "665f1a2b3c4d5e6f7a8b9c0e" }
 *     responses:
 *       200:
 *         description: Added to wishlist
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
wishlistRoutes.post("/add", authMiddleware, controller.add);

/**
 * @swagger
 * /api/v1/wishlist/remove/{itemId}:
 *   delete:
 *     summary: Remove item from wishlist
 *     tags: [Wishlist]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema: { type: string, example: "665f1a2b3c4d5e6f7a8b9c0f" }
 *         description: Wishlist item subdocument ObjectId
 *     responses:
 *       200:
 *         description: Removed from wishlist
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
wishlistRoutes.delete("/remove/:itemId", authMiddleware, controller.remove);

/**
 * @swagger
 * /api/v1/wishlist/clear:
 *   delete:
 *     summary: Clear all items from wishlist
 *     tags: [Wishlist]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wishlist cleared
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ApiSuccessResponse" }
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
wishlistRoutes.delete("/clear", authMiddleware, controller.clear);

export default wishlistRoutes;