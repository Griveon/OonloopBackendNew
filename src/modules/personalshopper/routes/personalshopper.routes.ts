import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { upload } from "../../../config/multer.config.js";
import { PersonalShopperController } from "../controllers/personalshopper.controller.js";
import {
    estimateSchema,
    createBookingSchema,
} from "../validations/personalshopper.validation.js";

const personalShopperRoutes = Router();
const controller = new PersonalShopperController();

// Public info + estimate (used before login on the pricing/preview screens)
/**
 * @swagger
 * /api/v1/personalshopper/pricing:
 *   get:
 *     summary: Get personal shopper pricing policy
 *     tags: [Personal Shopper]
 *     responses:
 *       200:
 *         description: Pricing policy fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 */
personalShopperRoutes.get("/pricing", controller.getPricing);

// Store reference image upload -> returns { url } for stores[].image
/**
 * @swagger
 * /api/v1/personalshopper/upload-image:
 *   post:
 *     summary: Upload a store reference image
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Image uploaded successfully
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
personalShopperRoutes.post(
    "/upload-image",
    authMiddleware,
    upload.single("image"),
    controller.uploadImage
);

/**
 * @swagger
 * /api/v1/personalshopper/estimate:
 *   post:
 *     summary: Calculate estimated time and cost for a personal shopper route
 *     tags: [Personal Shopper]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [stores, deliveryLocation]
 *             properties:
 *               stores:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 5
 *                 items:
 *                   type: object
 *                   required: [location]
 *                   properties:
 *                     location:
 *                       type: object
 *                       required: [lat, lng]
 *                       properties:
 *                         lat:
 *                           type: number
 *                           minimum: -90
 *                           maximum: 90
 *                         lng:
 *                           type: number
 *                           minimum: -180
 *                           maximum: 180
 *               deliveryLocation:
 *                 type: object
 *                 required: [lat, lng]
 *                 properties:
 *                   lat:
 *                     type: number
 *                     minimum: -90
 *                     maximum: 90
 *                   lng:
 *                     type: number
 *                     minimum: -180
 *                     maximum: 180
 *               origin:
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
 *     responses:
 *       200:
 *         description: Estimate calculated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
personalShopperRoutes.post(
    "/estimate",
    validateUsingZOD(estimateSchema),
    controller.estimate
);

// Authenticated booking actions
/**
 * @swagger
 * /api/v1/personalshopper/create:
 *   post:
 *     summary: Create a personal shopper booking
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [stores, delivery, shoppingAssistance]
 *             properties:
 *               stores:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 5
 *                 items:
 *                   type: object
 *                   required: [location, itemsToBuy]
 *                   properties:
 *                     storeName:
 *                       type: string
 *                       maxLength: 120
 *                     location:
 *                       type: object
 *                       required: [lat, lng]
 *                       properties:
 *                         lat:
 *                           type: number
 *                         lng:
 *                           type: number
 *                     itemsToBuy:
 *                       type: string
 *                     image:
 *                       type: string
 *               delivery:
 *                 type: object
 *                 required: [mobileNumber, location]
 *                 properties:
 *                   fullName:
 *                     type: string
 *                   mobileNumber:
 *                     type: string
 *                     minLength: 10
 *                     maxLength: 15
 *                   addressLine1:
 *                     type: string
 *                   addressLine2:
 *                     type: string
 *                   city:
 *                     type: string
 *                   state:
 *                     type: string
 *                   pincode:
 *                     type: string
 *                   country:
 *                     type: string
 *                   location:
 *                     type: object
 *                     required: [lat, lng]
 *                     properties:
 *                       lat:
 *                         type: number
 *                       lng:
 *                         type: number
 *               shoppingAssistance:
 *                 type: string
 *                 enum: [call, video_call, instructions_only]
 *               origin:
 *                 type: object
 *                 properties:
 *                   lat:
 *                     type: number
 *                   lng:
 *                     type: number
 *     responses:
 *       201:
 *         description: Personal shopper booked successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.post(
    "/create",
    authMiddleware,
    validateUsingZOD(createBookingSchema),
    controller.create
);

/**
 * @swagger
 * /api/v1/personalshopper/my:
 *   get:
 *     summary: Get authenticated customer's personal shopper bookings
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Bookings fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
personalShopperRoutes.get("/my", authMiddleware, controller.getMyBookings);

// Rider polls this to discover jobs assigned to them
/**
 * @swagger
 * /api/v1/personalshopper/rider/bookings:
 *   get:
 *     summary: Get personal shopper bookings assigned to the authenticated rider
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: scope
 *         required: false
 *         schema:
 *           type: string
 *           enum: [active, all]
 *           default: active
 *     responses:
 *       200:
 *         description: Assigned bookings
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
personalShopperRoutes.get("/rider/bookings", authMiddleware, controller.getRiderBookings);

// Offer/accept assignment (shopper flow only)
/**
 * @swagger
 * /api/v1/personalshopper/rider/requests:
 *   get:
 *     summary: Get open personal shopper requests available for riders to accept
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Open shopper requests
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
personalShopperRoutes.get("/rider/requests", authMiddleware, controller.getOpenRequests);

/**
 * @swagger
 * /api/v1/personalshopper/{id}/accept:
 *   post:
 *     summary: Accept an open personal shopper booking (rider)
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Request accepted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.post("/:id/accept", authMiddleware, controller.acceptBooking);

/**
 * @swagger
 * /api/v1/personalshopper/get/{id}:
 *   get:
 *     summary: Get personal shopper booking by ID
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Booking fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
personalShopperRoutes.get("/get/:id", authMiddleware, controller.getById);

// Delivery tracking (poll)
/**
 * @swagger
 * /api/v1/personalshopper/{id}/track:
 *   get:
 *     summary: Poll delivery tracking status for a personal shopper booking
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Tracking status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
personalShopperRoutes.get("/:id/track", authMiddleware, controller.track);

/**
 * @swagger
 * /api/v1/personalshopper/{id}/rider-location:
 *   get:
 *     summary: Get live or simulated rider coordinates for a booking
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Rider location
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.get("/:id/rider-location", authMiddleware, controller.riderLocation);

/**
 * @swagger
 * /api/v1/personalshopper/{id}/rider-location:
 *   post:
 *     summary: Push real GPS coordinates from the rider app
 *     tags: [Personal Shopper]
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
 *             required: [lat, lng]
 *             properties:
 *               lat:
 *                 type: number
 *               lng:
 *                 type: number
 *     responses:
 *       200:
 *         description: Rider location updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.post("/:id/rider-location", authMiddleware, controller.pushRiderLocation);

// Shopper photos (rider sends, customer approves)
/**
 * @swagger
 * /api/v1/personalshopper/{id}/photos:
 *   post:
 *     summary: Add a shopping photo to a booking (rider)
 *     tags: [Personal Shopper]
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
 *             required: [imageUrl]
 *             properties:
 *               imageUrl:
 *                 type: string
 *               caption:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [info, approval, payment]
 *               requiresApproval:
 *                 type: boolean
 *               storeId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Photo added
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.post("/:id/photos", authMiddleware, controller.addPhoto);

/**
 * @swagger
 * /api/v1/personalshopper/{id}/photos:
 *   get:
 *     summary: Get shopping photos for a booking
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Photos fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
personalShopperRoutes.get("/:id/photos", authMiddleware, controller.getPhotos);

/**
 * @swagger
 * /api/v1/personalshopper/photos/{photoId}/respond:
 *   put:
 *     summary: Respond to a shopping photo (customer)
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: photoId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action]
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [approve, reject, paid, deny]
 *               remark:
 *                 type: string
 *     responses:
 *       200:
 *         description: Photo updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.put("/photos/:photoId/respond", authMiddleware, controller.respondPhoto);

/**
 * @swagger
 * /api/v1/personalshopper/cancel/{id}:
 *   put:
 *     summary: Cancel a personal shopper booking
 *     tags: [Personal Shopper]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Booking cancelled
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
personalShopperRoutes.put("/cancel/:id", authMiddleware, controller.cancel);

export default personalShopperRoutes;
