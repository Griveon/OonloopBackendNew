import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { UserProfileController } from "../controllers/userprofile.controller.js";
import { UserDashboardController } from "../controllers/userdashboard.controller.js";

const userProfileRoutes = Router();
const controller = new UserProfileController();
const dashboardController = new UserDashboardController();

/**
 * @swagger
 * tags:
 *   name: User Profile
 *   description: User extended profile, dashboard, and saved addresses management
 */

/**
 * @swagger
 * /api/v1/userprofile/me:
 *   get:
 *     summary: Get authenticated user's profile
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
userProfileRoutes.get("/me", authMiddleware, controller.getProfile);

/**
 * @swagger
 * /api/v1/userprofile/dashboard:
 *   get:
 *     summary: Get authenticated user's dashboard summary
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userProfileRoutes.get("/dashboard", authMiddleware, dashboardController.getDashboard);

/**
 * @swagger
 * /api/v1/userprofile/create:
 *   post:
 *     summary: Create a user profile for the authenticated user
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Profile created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userProfileRoutes.post(
    "/create",
    authMiddleware,
    controller.createProfile
);

/**
 * @swagger
 * /api/v1/userprofile/update:
 *   put:
 *     summary: Update authenticated user's profile
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               bio:
 *                 type: string
 *                 maxLength: 500
 *               profileImage:
 *                 type: object
 *                 properties:
 *                   url:
 *                     type: string
 *                   name:
 *                     type: string
 *                   alt:
 *                     type: string
 *                   isPrimary:
 *                     type: boolean
 *               coverImage:
 *                 type: object
 *                 properties:
 *                   url:
 *                     type: string
 *                   name:
 *                     type: string
 *                   alt:
 *                     type: string
 *                   isPrimary:
 *                     type: boolean
 *               gallery:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                     name:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     isPrimary:
 *                       type: boolean
 *               companyName:
 *                 type: string
 *               vehicleDetails:
 *                 type: string
 *               socialLinks:
 *                 type: object
 *                 properties:
 *                   linkedin:
 *                     type: string
 *                   twitter:
 *                     type: string
 *                   instagram:
 *                     type: string
 *                   website:
 *                     type: string
 *               preferences:
 *                 type: object
 *                 properties:
 *                   language:
 *                     type: string
 *                     default: en
 *                   notificationsEnabled:
 *                     type: boolean
 *                     default: true
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userProfileRoutes.put("/update", authMiddleware, controller.updateProfile);

/**
 * @swagger
 * /api/v1/userprofile/address:
 *   post:
 *     summary: Add a new delivery address to the user profile
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [addressLine1, city, state, country, postalCode, location]
 *             properties:
 *               label:
 *                 type: string
 *                 enum: [home, work, other]
 *                 default: home
 *               fullName:
 *                 type: string
 *                 example: Aaditya Sharma
 *               mobileNumber:
 *                 type: string
 *                 example: "9876543210"
 *               addressLine1:
 *                 type: string
 *                 example: 123 MG Road
 *               addressLine2:
 *                 type: string
 *                 example: Near Central Mall
 *               city:
 *                 type: string
 *                 example: Vadodara
 *               state:
 *                 type: string
 *                 example: Gujarat
 *               country:
 *                 type: string
 *                 example: India
 *               postalCode:
 *                 type: string
 *                 example: "390007"
 *               location:
 *                 type: object
 *                 required: [lat, lng]
 *                 properties:
 *                   lat:
 *                     type: number
 *                     minimum: -90
 *                     maximum: 90
 *                     example: 22.3072
 *                   lng:
 *                     type: number
 *                     minimum: -180
 *                     maximum: 180
 *                     example: 73.1812
 *               isDefault:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       200:
 *         description: Address added successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userProfileRoutes.post("/address", authMiddleware, controller.addAddress);

/**
 * @swagger
 * /api/v1/userprofile/address/update/{addressId}:
 *   put:
 *     summary: Update an existing address by addressId
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: addressId
 *         required: true
 *         schema:
 *           type: string
 *         description: Subdocument ObjectId of the address
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               label:
 *                 type: string
 *                 enum: [home, work, other]
 *               fullName:
 *                 type: string
 *               mobileNumber:
 *                 type: string
 *               addressLine1:
 *                 type: string
 *               addressLine2:
 *                 type: string
 *               city:
 *                 type: string
 *               state:
 *                 type: string
 *               country:
 *                 type: string
 *               postalCode:
 *                 type: string
 *               location:
 *                 type: object
 *                 properties:
 *                   lat:
 *                     type: number
 *                     minimum: -90
 *                     maximum: 90
 *                   lng:
 *                     type: number
 *                     minimum: -180
 *                     maximum: 180
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Address updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userProfileRoutes.put("/address/update/:addressId", authMiddleware, controller.updateAddress);

/**
 * @swagger
 * /api/v1/userprofile/address/{addressId}:
 *   delete:
 *     summary: Delete an address by addressId
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: addressId
 *         required: true
 *         schema:
 *           type: string
 *         description: Subdocument ObjectId of the address
 *     responses:
 *       200:
 *         description: Address deleted successfully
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
userProfileRoutes.delete("/address/:addressId", authMiddleware, controller.deleteAddress);

/**
 * @swagger
 * /api/v1/userprofile/address/default/{addressId}:
 *   put:
 *     summary: Set an address as the default address
 *     tags: [User Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: addressId
 *         required: true
 *         schema:
 *           type: string
 *         description: Subdocument ObjectId of the address
 *     responses:
 *       200:
 *         description: Default address updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userProfileRoutes.put("/address/default/:addressId", authMiddleware, controller.setDefaultAddress);

export default userProfileRoutes;