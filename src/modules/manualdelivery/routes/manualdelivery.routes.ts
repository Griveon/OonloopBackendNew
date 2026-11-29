import { Router } from "express";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";
import { ManualDeliveryController } from "../controllers/manualdelivery.controller.js";
import {
    createManualDeliverySchema,
    updateManualDeliverySchema,
    assignDriverSchema,
    cancelDeliverySchema,
    calculateDistanceSchema,
} from "../validations/manualdelivery.validation.js";

const manualDeliveryRoutes = Router();
const controller = new ManualDeliveryController();

/**
 * Vendor & Admin endpoints
 */

// Get authenticated vendor's registered store pickup address snapshot
/**
 * @swagger
 * /api/v1/manual-deliveries/pickup-default:
 *   get:
 *     summary: Get authenticated vendor's registered store pickup address
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Default pickup address retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.get(
    "/pickup-default",
    authMiddleware,
    controller.getDefaultPickup
);

// Preview distance calculation between vendor store (or given coords) and dropoff
/**
 * @swagger
 * /api/v1/manual-deliveries/calculate-distance:
 *   post:
 *     summary: Preview distance and pricing calculation between pickup and dropoff
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pickup:
 *                 oneOf:
 *                   - type: string
 *                   - type: object
 *                     properties:
 *                       latitude:
 *                         type: number
 *                       longitude:
 *                         type: number
 *                       mapLink:
 *                         type: string
 *                       mapUrl:
 *                         type: string
 *                       addressLine1:
 *                         type: string
 *                       formattedAddress:
 *                         type: string
 *               dropoff:
 *                 oneOf:
 *                   - type: string
 *                   - type: object
 *                     properties:
 *                       latitude:
 *                         type: number
 *                       longitude:
 *                         type: number
 *                       mapLink:
 *                         type: string
 *                       mapUrl:
 *                         type: string
 *                       addressLine1:
 *                         type: string
 *                       formattedAddress:
 *                         type: string
 *               mapLink:
 *                 type: string
 *               mapUrl:
 *                 type: string
 *               dropoffAddress:
 *                 type: object
 *                 properties:
 *                   latitude:
 *                     type: number
 *                   longitude:
 *                     type: number
 *                   mapLink:
 *                     type: string
 *                   mapUrl:
 *                     type: string
 *                   addressLine1:
 *                     type: string
 *                   formattedAddress:
 *                     type: string
 *     responses:
 *       200:
 *         description: Distance and pricing calculated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.post(
    "/calculate-distance",
    authMiddleware,
    validateUsingZOD(calculateDistanceSchema),
    controller.calculateDistance
);

import manualDeliveryDriverRoutes from "./manualdelivery-driver.routes.js";

// Driver subroutes (MUST be registered before dynamic "/:id" routes to avoid route shadowing)
manualDeliveryRoutes.use("/driver", manualDeliveryDriverRoutes);

// Create manual delivery
/**
 * @swagger
 * /api/v1/manual-deliveries:
 *   post:
 *     summary: Create a new manual delivery request
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [customer, dropoff]
 *             properties:
 *               customer:
 *                 type: object
 *                 required: [name, mobileNumber]
 *                 properties:
 *                   name:
 *                     type: string
 *                     minLength: 2
 *                     maxLength: 100
 *                   mobileNumber:
 *                     type: string
 *                     pattern: "^[0-9]{10,15}$"
 *                   countryCode:
 *                     type: string
 *                     default: "+91"
 *                   customerId:
 *                     type: string
 *                     nullable: true
 *               dropoff:
 *                 type: object
 *                 required: [addressLine1]
 *                 properties:
 *                   addressLine1:
 *                     type: string
 *                     minLength: 2
 *                     maxLength: 255
 *                   addressLine2:
 *                     type: string
 *                   area:
 *                     type: string
 *                   city:
 *                     type: string
 *                   state:
 *                     type: string
 *                   postalCode:
 *                     type: string
 *                   country:
 *                     type: string
 *                     default: India
 *                   landmark:
 *                     type: string
 *                   latitude:
 *                     type: number
 *                     nullable: true
 *                   longitude:
 *                     type: number
 *                     nullable: true
 *                   formattedAddress:
 *                     type: string
 *                   mapLink:
 *                     type: string
 *                     nullable: true
 *               customerNotes:
 *                 type: string
 *                 maxLength: 1000
 *               vendorId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Manual delivery created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.post(
    "/",
    authMiddleware,
    validateUsingZOD(createManualDeliverySchema),
    controller.create
);

// List accessible deliveries (vendor sees own, admin sees all, with filters)
/**
 * @swagger
 * /api/v1/manual-deliveries:
 *   get:
 *     summary: List accessible manual deliveries with pagination and filters
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [CREATED, ASSIGNED, ACCEPTED, PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, CANCELLED, FAILED]
 *       - in: query
 *         name: customerMobile
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: deliveryNumber
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: vendorId
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: startDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: endDate
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: sortBy
 *         required: false
 *         schema:
 *           type: string
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         required: false
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Manual deliveries fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PaginatedResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.get(
    "/",
    authMiddleware,
    controller.getAll
);

// Get single delivery details by ID
/**
 * @swagger
 * /api/v1/manual-deliveries/{id}:
 *   get:
 *     summary: Get single manual delivery details by ID
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Manual delivery details fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.get(
    "/:id",
    authMiddleware,
    controller.getById
);

// Get delivery pricing summary
/**
 * @swagger
 * /api/v1/manual-deliveries/{id}/summary:
 *   get:
 *     summary: Get pricing breakdown and payment status for a manual delivery
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Delivery pricing summary retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.get(
    "/:id/summary",
    authMiddleware,
    controller.getSummary
);

// Update eligible delivery fields (when CREATED)
/**
 * @swagger
 * /api/v1/manual-deliveries/{id}:
 *   patch:
 *     summary: Update eligible manual delivery fields (when in CREATED status)
 *     tags: [Manual Deliveries]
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
 *               customer:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                   mobileNumber:
 *                     type: string
 *                   countryCode:
 *                     type: string
 *                   customerId:
 *                     type: string
 *                     nullable: true
 *               dropoff:
 *                 type: object
 *                 properties:
 *                   addressLine1:
 *                     type: string
 *                   addressLine2:
 *                     type: string
 *                   area:
 *                     type: string
 *                   city:
 *                     type: string
 *                   state:
 *                     type: string
 *                   postalCode:
 *                     type: string
 *                   country:
 *                     type: string
 *                   landmark:
 *                     type: string
 *                   latitude:
 *                     type: number
 *                     nullable: true
 *                   longitude:
 *                     type: number
 *                     nullable: true
 *                   formattedAddress:
 *                     type: string
 *                   mapLink:
 *                     type: string
 *                     nullable: true
 *               customerNotes:
 *                 type: string
 *                 maxLength: 1000
 *     responses:
 *       200:
 *         description: Manual delivery updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.patch(
    "/:id",
    authMiddleware,
    validateUsingZOD(updateManualDeliverySchema),
    controller.update
);

// Assign driver
/**
 * @swagger
 * /api/v1/manual-deliveries/{id}/assign-driver:
 *   post:
 *     summary: Assign a driver to a manual delivery
 *     tags: [Manual Deliveries]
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
 *             required: [driverId]
 *             properties:
 *               driverId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Driver assigned successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.post(
    "/:id/assign-driver",
    authMiddleware,
    validateUsingZOD(assignDriverSchema),
    controller.assignDriver
);

// Cancel delivery
/**
 * @swagger
 * /api/v1/manual-deliveries/{id}/cancel:
 *   post:
 *     summary: Cancel a manual delivery
 *     tags: [Manual Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 maxLength: 300
 *     responses:
 *       200:
 *         description: Manual delivery cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
manualDeliveryRoutes.post(
    "/:id/cancel",
    authMiddleware,
    validateUsingZOD(cancelDeliverySchema),
    controller.cancel
);


export default manualDeliveryRoutes;
