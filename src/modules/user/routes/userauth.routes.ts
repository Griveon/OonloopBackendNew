import { Router } from "express";
import { UserSingupController } from "../controllers/usersignup.controller.js";
import { validate } from "../../user/middlewares/validate.middleware.js";
import { signupSchema } from "../validations/user.validation.js";
import { UserLoginController } from "../controllers/userlogin.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { UserController } from "../controllers/userprofile.controller.js";
import { UserMainController } from "../controllers/user.controller.js";

const userAuthRoutes = Router();
const userSingupController = new UserSingupController();
const userLoginController = new UserLoginController();
const userController = new UserController();
const userMainController = new UserMainController();

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: User authentication, OTP verification, PIN management, and account operations
 */

/**
 * @swagger
 * /api/v1/auth/signup:
 *   post:
 *     summary: Register a new user or add a new role to an existing account
 *     description: >
 *       Registers a new account for `user`, `vendor`, `driver`, or `admin`.
 *       For `user` role, only `mobileNumber` and 6-digit `pin` are required.
 *       For `admin`, `vendor`, and `driver` roles, `firstName`, `email`, and `password` (min 6 chars) are required.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *                 example: Aaditya
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *                 example: Sharma
 *               email:
 *                 type: string
 *                 format: email
 *                 example: aaditya@example.com
 *               mobileNumber:
 *                 type: string
 *                 pattern: "^[6-9]\\d{9}$"
 *                 example: "9876543210"
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *                 example: "1998-05-15"
 *               gender:
 *                 type: string
 *                 enum: [male, female, other]
 *                 example: male
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 maxLength: 100
 *                 example: Secret@123
 *               pin:
 *                 type: string
 *                 pattern: "^\\d{6}$"
 *                 example: "123456"
 *               role:
 *                 type: string
 *                 enum: [admin, user, vendor, driver]
 *                 default: user
 *                 example: user
 *     responses:
 *       201:
 *         description: User registered successfully or role added to existing user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
userAuthRoutes.post(
    "/signup",
    userSingupController.signup
);

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Login with email or mobile number and 6-digit PIN
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [identifier, pin, role]
 *             properties:
 *               identifier:
 *                 type: string
 *                 description: Registered email address or 10-digit mobile number
 *                 example: "9876543210"
 *               pin:
 *                 type: string
 *                 example: "123456"
 *               role:
 *                 type: string
 *                 enum: [admin, user, vendor, driver]
 *                 example: user
 *     responses:
 *       200:
 *         description: Login successful; returns user, optional driverProfile, and JWT token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userAuthRoutes.post(
    "/login",
    userLoginController.login
);

/**
 * @swagger
 * /api/v1/auth/user/update:
 *   put:
 *     summary: Update authenticated user's basic profile details
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 minLength: 2
 *                 example: Aaditya
 *               lastName:
 *                 type: string
 *                 example: Sharma
 *               email:
 *                 type: string
 *                 format: email
 *                 example: aaditya@example.com
 *               mobileNumber:
 *                 type: string
 *                 example: "9876543210"
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *                 example: "1998-05-15"
 *               gender:
 *                 type: string
 *                 enum: [male, female, other]
 *                 example: male
 *               pin:
 *                 type: string
 *                 example: "123456"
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
userAuthRoutes.put("/user/update", authMiddleware, userController.updateProfile);

/**
 * @swagger
 * /api/v1/auth/send-otp:
 *   post:
 *     summary: Send a 6-digit OTP to a registered mobile number via WhatsApp
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobile]
 *             properties:
 *               mobile:
 *                 type: string
 *                 example: "9876543210"
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
userAuthRoutes.post("/send-otp", userLoginController.sendOtp);

/**
 * @swagger
 * /api/v1/auth/user/me:
 *   get:
 *     summary: Get the currently authenticated user's account details
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
userAuthRoutes.get("/user/me", authMiddleware, userController.getProfile);

/**
 * @swagger
 * /api/v1/auth/verify-otp:
 *   post:
 *     summary: Verify OTP and login user for the requested role
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobile, otp, role]
 *             properties:
 *               mobile:
 *                 type: string
 *                 example: "9876543210"
 *               otp:
 *                 type: string
 *                 example: "123456"
 *               role:
 *                 type: string
 *                 enum: [admin, user, vendor, driver]
 *                 example: user
 *     responses:
 *       200:
 *         description: Login successful; returns user, optional driverProfile, and JWT token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userAuthRoutes.post("/verify-otp", userLoginController.verifyOtp);

/**
 * @swagger
 * /api/v1/auth/update-user-pin:
 *   put:
 *     summary: Update a user's 6-digit PIN by mobile number and role
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [mobile, pin, role]
 *             properties:
 *               mobile:
 *                 type: string
 *                 example: "9876543210"
 *               pin:
 *                 type: string
 *                 pattern: "^\\d{6}$"
 *                 example: "654321"
 *               role:
 *                 type: string
 *                 enum: [admin, user, vendor, driver]
 *                 example: user
 *     responses:
 *       200:
 *         description: PIN updated successfully; returns user and new JWT token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
userAuthRoutes.put("/update-user-pin", userLoginController.updatePin);

/**
 * @swagger
 * /api/v1/auth/user/account:
 *   delete:
 *     summary: Permanently delete the currently authenticated user's account
 *     description: Requires `confirmation` set to `"DELETE"`, plus `pin` (if the account has a PIN) or `password` (fallback).
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [confirmation]
 *             properties:
 *               confirmation:
 *                 type: string
 *                 enum: [DELETE]
 *                 example: DELETE
 *               pin:
 *                 type: string
 *                 example: "123456"
 *               password:
 *                 type: string
 *                 example: current-password
 *     responses:
 *       200:
 *         description: Account deleted permanently
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userAuthRoutes.delete(
    "/user/account",
    authMiddleware,
    userMainController.deleteAccount
);

export default userAuthRoutes;