import { Router } from "express";
import { VendorProfileController } from "../controllers/vendorprofile.controller.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { upload } from "../../../config/multer.config.js";
import { VendorKycController } from "../controllers/vendorkyc.controller.js";

const vendorProfileRoutes = Router();

const controller = new VendorProfileController();
const vendorKYCController = new VendorKycController();

/**
 * @swagger
 * tags:
 *   name: Vendor Profile
 *   description: Vendor store profile, holiday status, KYC documents, and store/profile images
 */

/**
 * @swagger
 * /api/v1/vendor-profile/create:
 *   post:
 *     summary: Create a new vendor profile
 *     tags: [Vendor Profile]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [user, businessType, storeName, storeLocationAddress]
 *             properties:
 *               user:
 *                 type: string
 *                 description: MongoDB ObjectId of the linked User
 *                 example: "665f1a2b3c4d5e6f7a8b9c0d"
 *               businessType:
 *                 type: string
 *                 enum: [individual, proprietorship, partnership, private_limited, llp, public_limited]
 *               storeName:
 *                 type: string
 *                 minLength: 2
 *                 example: Fresh Mart
 *               storeLogo:
 *                 type: string
 *                 format: uri
 *               storeImages:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [url]
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                     name:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     isPrimary:
 *                       type: boolean
 *                     position:
 *                       type: number
 *               storeLocationAddress:
 *                 type: object
 *                 required: [addressLine1, city, state, postalCode, location]
 *                 properties:
 *                   addressLine1:
 *                     type: string
 *                   addressLine2:
 *                     type: string
 *                   landmark:
 *                     type: string
 *                   city:
 *                     type: string
 *                   state:
 *                     type: string
 *                   country:
 *                     type: string
 *                     default: India
 *                   postalCode:
 *                     type: string
 *                     pattern: "^\\d{4,8}$"
 *                   latitude:
 *                     type: number
 *                   longitude:
 *                     type: number
 *                   location:
 *                     type: object
 *                     required: [type, coordinates]
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [Point]
 *                       coordinates:
 *                         type: array
 *                         items:
 *                           type: number
 *                         minItems: 2
 *                         maxItems: 2
 *                         description: "[longitude, latitude]"
 *               gstNumber:
 *                 type: string
 *                 pattern: "^\\d{2}[A-Z]{5}\\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"
 *               panNumber:
 *                 type: string
 *                 pattern: "^[A-Z]{5}[0-9]{4}[A-Z]{1}$"
 *               workingHours:
 *                 type: object
 *                 properties:
 *                   openingTime:
 *                     type: string
 *                     example: "09:00"
 *                   closingTime:
 *                     type: string
 *                     example: "21:00"
 *               workingDays:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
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
 *     responses:
 *       201:
 *         description: Vendor created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
vendorProfileRoutes.post(
    "/create",
    controller.createVendor
);

/**
 * @swagger
 * /api/v1/vendor-profile/get/{id}:
 *   get:
 *     summary: Get vendor profile and linked user by ID
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Vendor fetched successfully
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
vendorProfileRoutes.get(
    "/get/:id",
    authMiddleware,
    controller.getVendorById
);

/**
 * @swagger
 * /api/v1/vendor-profile/getall:
 *   get:
 *     summary: Get paginated list of all vendors
 *     tags: [Vendor Profile]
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
 *         description: Vendors fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
vendorProfileRoutes.get(
    "/getall",
    authMiddleware,
    controller.getAllVendors
);

/**
 * @swagger
 * /api/v1/vendor-profile/update/{id}:
 *   put:
 *     summary: Update a vendor profile by vendor ID
 *     tags: [Vendor Profile]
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
 *               businessType:
 *                 type: string
 *                 enum: [individual, proprietorship, partnership, private_limited, llp, public_limited]
 *               storeName:
 *                 type: string
 *               storeLogo:
 *                 type: string
 *                 format: uri
 *               storeLocationAddress:
 *                 type: object
 *               gstNumber:
 *                 type: string
 *               panNumber:
 *                 type: string
 *               workingHours:
 *                 type: object
 *                 properties:
 *                   openingTime:
 *                     type: string
 *                   closingTime:
 *                     type: string
 *               workingDays:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
 *               bankDetails:
 *                 type: object
 *     responses:
 *       200:
 *         description: Vendor updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorProfileRoutes.put(
    "/update/:id",
    authMiddleware,
    controller.updateVendor
);

/**
 * @swagger
 * /api/v1/vendor-profile/delete/{id}:
 *   delete:
 *     summary: Delete a vendor profile by vendor ID
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Vendor deleted successfully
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
vendorProfileRoutes.delete(
    "/delete/:id",
    authMiddleware,
    controller.deleteVendor
);

/**
 * @swagger
 * /api/v1/vendor-profile/holiday/{id}:
 *   put:
 *     summary: Toggle vendor holiday status
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID of the vendor
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [isOnHoliday]
 *             properties:
 *               isOnHoliday:
 *                 type: boolean
 *                 example: true
 *               holidayMessage:
 *                 type: string
 *                 example: Closed for Diwali holidays
 *     responses:
 *       200:
 *         description: Holiday status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorProfileRoutes.put(
    "/holiday/:id",
    authMiddleware,
    controller.toggleHolidayStatus
);

/**
 * @swagger
 * /api/v1/vendor-profile/approve-kyc/{id}:
 *   put:
 *     summary: Approve a vendor's KYC
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: KYC approved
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
vendorProfileRoutes.put(
    "/approve-kyc/:id",
    authMiddleware,
    controller.approveKyc
);

/**
 * @swagger
 * /api/v1/vendor-profile/reject-kyc/{id}:
 *   put:
 *     summary: Reject a vendor's KYC
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: KYC rejected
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
vendorProfileRoutes.put(
    "/reject-kyc/:id",
    authMiddleware,
    controller.rejectKyc
);

/**
 * @swagger
 * /api/v1/vendor-profile/check-profile-completed/{id}:
 *   get:
 *     summary: Check whether a vendor profile exists for a user ID
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to check
 *     responses:
 *       200:
 *         description: Profile completion status fetched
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
vendorProfileRoutes.get(
    "/check-profile-completed/:id",
    authMiddleware,
    controller.checkProfileCompleted
);

/**
 * @swagger
 * /api/v1/vendor-profile/checkkyc/{id}:
 *   get:
 *     summary: Check vendor KYC status by user ID
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to check KYC status for
 *     responses:
 *       200:
 *         description: KYC status fetched successfully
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
vendorProfileRoutes.get(
    "/checkkyc/:id",
    authMiddleware,
    controller.checkKYCStatus
);

/**
 * @swagger
 * /api/v1/vendor-profile/kycdocuments/upload:
 *   post:
 *     summary: Upload one or more KYC documents for the authenticated vendor
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               gstCertificate:
 *                 type: string
 *                 format: binary
 *               panCard:
 *                 type: string
 *                 format: binary
 *               cancelledCheque:
 *                 type: string
 *                 format: binary
 *               storeRegistration:
 *                 type: string
 *                 format: binary
 *               aadhaarCard:
 *                 type: string
 *                 format: binary
 *               tradeLicense:
 *                 type: string
 *                 format: binary
 *               udyamAadhaar:
 *                 type: string
 *                 format: binary
 *               shopActLicense:
 *                 type: string
 *                 format: binary
 *               certificateOfIncorporation:
 *                 type: string
 *                 format: binary
 *               other:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Vendor KYC documents uploaded successfully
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
vendorProfileRoutes.post(
    "/kycdocuments/upload",
    authMiddleware,
    upload.fields([
        { name: "gstCertificate", maxCount: 1 },
        { name: "panCard", maxCount: 1 },
        { name: "cancelledCheque", maxCount: 1 },
        { name: "storeRegistration", maxCount: 1 },
        { name: "aadhaarCard", maxCount: 1 },
        { name: "tradeLicense", maxCount: 1 },
        { name: "udyamAadhaar", maxCount: 1 },
        { name: "shopActLicense", maxCount: 1 },
        { name: "certificateOfIncorporation", maxCount: 1 },
        { name: "other", maxCount: 1 },
    ]),
    vendorKYCController.upload
);

/**
 * @swagger
 * /api/v1/vendor-profile/kycdocuments/get:
 *   get:
 *     summary: Get uploaded KYC documents for the authenticated vendor
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Vendor KYC documents fetched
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
vendorProfileRoutes.get(
    "/kycdocuments/get",
    authMiddleware,
    vendorKYCController.getKycDocuments
);

/**
 * @swagger
 * /api/v1/vendor-profile/kycdocuments/preview:
 *   get:
 *     summary: Get uploaded KYC documents with signed preview URLs for the authenticated vendor
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Vendor KYC documents preview URLs fetched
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
vendorProfileRoutes.get(
    "/kycdocuments/preview",
    authMiddleware,
    vendorKYCController.getKycDocumentsWithPreview
);

/**
 * @swagger
 * /api/v1/vendor-profile/kycdocuments/status:
 *   get:
 *     summary: Get KYC verification status for the authenticated vendor
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Vendor KYC status fetched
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
vendorProfileRoutes.get(
    "/kycdocuments/status",
    authMiddleware,
    vendorKYCController.checkKycStatus
);

/**
 * @swagger
 * /api/v1/vendor-profile/delete/kycdocuments/{docKey}:
 *   delete:
 *     summary: Delete a specific KYC document by document key
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: docKey
 *         required: true
 *         schema:
 *           type: string
 *           enum:
 *             - gstCertificate
 *             - panCard
 *             - cancelledCheque
 *             - storeRegistration
 *             - aadhaarCard
 *             - tradeLicense
 *             - udyamAadhaar
 *             - shopActLicense
 *             - certificateOfIncorporation
 *             - other
 *         description: Key of the KYC document to delete
 *     responses:
 *       200:
 *         description: Vendor KYC document deleted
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
vendorProfileRoutes.delete(
    "/delete/kycdocuments/:docKey",
    authMiddleware,
    vendorKYCController.deleteKycDocument
);

/**
 * @swagger
 * /api/v1/vendor-profile/profileimage:
 *   put:
 *     summary: Upload or update authenticated vendor's profile/store logo image
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [profileImage]
 *             properties:
 *               profileImage:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Profile image updated successfully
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
vendorProfileRoutes.put(
    "/profileimage",
    authMiddleware,
    upload.single("profileImage"),
    controller.updateProfileImage
);

/**
 * @swagger
 * /api/v1/vendor-profile/store-images:
 *   post:
 *     summary: Upload up to 10 store images for the authenticated vendor
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [images]
 *             properties:
 *               images:
 *                 type: array
 *                 maxItems: 10
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Store images uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorProfileRoutes.post(
    "/store-images",
    authMiddleware,
    upload.array("images", 10),
    controller.uploadStoreImages
);

/**
 * @swagger
 * /api/v1/vendor-profile/store-images:
 *   put:
 *     summary: Update store images metadata or ordering
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [storeImages]
 *             properties:
 *               storeImages:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [url]
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                     name:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     isPrimary:
 *                       type: boolean
 *                     position:
 *                       type: number
 *     responses:
 *       200:
 *         description: Store images updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorProfileRoutes.put(
    "/store-images",
    authMiddleware,
    controller.updateStoreImages
);

/**
 * @swagger
 * /api/v1/vendor-profile/store-images:
 *   delete:
 *     summary: Remove a store image by URL
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [imageUrl]
 *             properties:
 *               imageUrl:
 *                 type: string
 *                 format: uri
 *     responses:
 *       200:
 *         description: Store image removed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorProfileRoutes.delete(
    "/store-images",
    authMiddleware,
    controller.removeStoreImage
);

/**
 * @swagger
 * /api/v1/vendor-profile/store-images:
 *   get:
 *     summary: Get all store images for the authenticated vendor
 *     tags: [Vendor Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Store images fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
vendorProfileRoutes.get(
    "/store-images",
    authMiddleware,
    controller.getStoreImages
);

export default vendorProfileRoutes;