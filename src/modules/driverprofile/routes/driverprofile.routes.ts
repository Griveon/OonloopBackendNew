import { Router } from "express";
import { DriverProfileController } from "../controllers/driverprofile.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { DriverKycController } from "../controllers/driverkyc.controller.js";
import { upload } from "../../../config/multer.config.js";

const driverProfileRoutes = Router();

const controller = new DriverProfileController();
const driverKYCController = new DriverKycController();


/**
 * @swagger
 * tags:
 *   name: Driver Profile
 *   description: Driver profile management and KYC document operations
 */

/**
 * @swagger
 * /api/v1/driverprofile/create:
 *   post:
 *     summary: Create a new driver profile
 *     tags: [Driver Profile]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [user, drivingLicenseNumber, vehicleType, vehicleNumber]
 *             properties:
 *               user:
 *                 type: string
 *                 description: MongoDB ObjectId of the linked User
 *                 example: "665f1a2b3c4d5e6f7a8b9c0d"
 *               profileImage:
 *                 type: string
 *               drivingLicenseNumber:
 *                 type: string
 *                 example: "GJ0620200012345"
 *               drivingLicenseExpiry:
 *                 type: string
 *                 format: date
 *                 example: "2030-12-31"
 *               aadhaarNumber:
 *                 type: string
 *                 pattern: "^\\d{12}$"
 *                 example: "123456789012"
 *               panNumber:
 *                 type: string
 *                 pattern: "^[A-Z]{5}[0-9]{4}[A-Z]{1}$"
 *                 example: "ABCDE1234F"
 *               vehicleType:
 *                 type: string
 *                 enum: [bike, car, auto, truck, van]
 *                 example: bike
 *               vehicleNumber:
 *                 type: string
 *                 example: "GJ06AB1234"
 *               vehicleModel:
 *                 type: string
 *                 example: Activa 6G
 *               vehicleBrand:
 *                 type: string
 *                 example: Honda
 *               vehicleYear:
 *                 type: integer
 *                 minimum: 1990
 *                 example: 2023
 *               bankDetails:
 *                 type: object
 *                 properties:
 *                   accountHolder:
 *                     type: string
 *                   bankName:
 *                     type: string
 *                   accountNumber:
 *                     type: string
 *                     pattern: "^\\d{9,18}$"
 *                   ifsc:
 *                     type: string
 *                     pattern: "^[A-Z]{4}0[A-Z0-9]{6}$"
 *               currentLocation:
 *                 type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [Point]
 *                     default: Point
 *                   coordinates:
 *                     type: array
 *                     items:
 *                       type: number
 *                     minItems: 2
 *                     maxItems: 2
 *                     description: "[longitude, latitude]"
 *               isOnline:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       201:
 *         description: Driver created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
driverProfileRoutes.post(
    "/create",
    controller.createDriver
);

/**
 * @swagger
 * /api/v1/driverprofile/get/{id}:
 *   get:
 *     summary: Get driver profile by driver ID
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Driver fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
driverProfileRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getDriverById
);

/**
 * @swagger
 * /api/v1/driverprofile/getall:
 *   get:
 *     summary: Get paginated list of all drivers
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - $ref: "#/components/parameters/SearchParam"
 *     responses:
 *       200:
 *         description: Drivers fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
driverProfileRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAllDrivers
);

/**
 * @swagger
 * /api/v1/driverprofile/update/{id}:
 *   put:
 *     summary: Update a driver profile by driver ID
 *     tags: [Driver Profile]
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
 *               profileImage:
 *                 type: string
 *               drivingLicenseNumber:
 *                 type: string
 *               drivingLicenseExpiry:
 *                 type: string
 *                 format: date
 *               aadhaarNumber:
 *                 type: string
 *               panNumber:
 *                 type: string
 *               vehicleType:
 *                 type: string
 *                 enum: [bike, car, auto, truck, van]
 *               vehicleNumber:
 *                 type: string
 *               vehicleModel:
 *                 type: string
 *               vehicleBrand:
 *                 type: string
 *               vehicleYear:
 *                 type: integer
 *               bankDetails:
 *                 type: object
 *               currentLocation:
 *                 type: object
 *               isOnline:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Driver updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
driverProfileRoutes.put(
    "/update/:id",
    authMiddleware,
    controller.updateDriver
);

/**
 * @swagger
 * /api/v1/driverprofile/delete/{id}:
 *   delete:
 *     summary: Delete a driver profile by driver ID
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Driver deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
driverProfileRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.deleteDriver
);

/**
 * @swagger
 * /api/v1/driverprofile/kycdocuments/upload:
 *   post:
 *     summary: Upload one or more KYC documents for the authenticated driver
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               aadhaarCard:
 *                 type: string
 *                 format: binary
 *               panCard:
 *                 type: string
 *                 format: binary
 *               drivingLicense:
 *                 type: string
 *                 format: binary
 *               rcBook:
 *                 type: string
 *                 format: binary
 *               insurance:
 *                 type: string
 *                 format: binary
 *               vehiclePermit:
 *                 type: string
 *                 format: binary
 *               pollutionCertificate:
 *                 type: string
 *                 format: binary
 *               profilePhoto:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Driver KYC documents uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
driverProfileRoutes.post(
    "/kycdocuments/upload",
    authMiddleware,
    upload.fields([
        { name: "aadhaarCard", maxCount: 1 },
        { name: "panCard", maxCount: 1 },
        { name: "drivingLicense", maxCount: 1 },
        { name: "rcBook", maxCount: 1 },
        { name: "insurance", maxCount: 1 },
        { name: "vehiclePermit", maxCount: 1 },
        { name: "pollutionCertificate", maxCount: 1 },
        { name: "profilePhoto", maxCount: 1 },
    ]),
    driverKYCController.upload
);

/**
 * @swagger
 * /api/v1/driverprofile/kycdocuments/preview:
 *   get:
 *     summary: Get uploaded KYC documents with signed preview URLs for the authenticated driver
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Driver KYC documents preview URLs fetched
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
driverProfileRoutes.get(
    "/kycdocuments/preview",
    authMiddleware,
    driverKYCController.getKycDocumentsWithPreview
);

/**
 * @swagger
 * /api/v1/driverprofile/kycdocuments/get:
 *   get:
 *     summary: Get uploaded KYC documents for the authenticated driver
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Driver KYC documents fetched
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
driverProfileRoutes.get(
    "/kycdocuments/get",
    authMiddleware,
    driverKYCController.getKycDocuments
);

/**
 * @swagger
 * /api/v1/driverprofile/delete/kycdocuments/{docKey}:
 *   delete:
 *     summary: Delete a specific driver KYC document by document key
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: docKey
 *         required: true
 *         schema:
 *           type: string
 *           enum:
 *             - aadhaarCard
 *             - panCard
 *             - drivingLicense
 *             - rcBook
 *             - insurance
 *             - vehiclePermit
 *             - pollutionCertificate
 *             - profilePhoto
 *         description: Key of the KYC document to delete
 *     responses:
 *       200:
 *         description: Driver KYC document deleted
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
driverProfileRoutes.delete(
    "/delete/kycdocuments/:docKey",
    authMiddleware,
    driverKYCController.deleteKycDocument
);

/**
 * @swagger
 * /api/v1/driverprofile/status:
 *   get:
 *     summary: Get KYC verification status for the authenticated driver
 *     tags: [Driver Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Driver KYC status fetched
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
driverProfileRoutes.get(
    "/status",
    authMiddleware,
    driverKYCController.checkKycStatus
);


export default driverProfileRoutes;