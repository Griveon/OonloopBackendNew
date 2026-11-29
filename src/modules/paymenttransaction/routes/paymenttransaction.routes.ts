import { Router } from "express";
import { PaymentTransactionController } from "../controllers/paymenttransaction.controller.js";
import { createPaymentTransactionSchema } from "../validations/paymenttransaction.validation.js";
import { authMiddleware } from "../../../middlewares/authmiddleware/auth.middleware.js";
import { validateUsingZOD } from "../../../utils/zodvalidate.util.js";

const paymentTransactionsRoutes = Router();
const controller = new PaymentTransactionController();

/**
 * @swagger
 * /api/v1/paymenttransaction/create:
 *   post:
 *     summary: Create a generic payment transaction
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [paymentMethod, providerConnection, amount, userId]
 *             properties:
 *               paymentMethod:
 *                 type: string
 *               providerConnection:
 *                 type: string
 *               amount:
 *                 type: number
 *                 description: Amount in paise
 *               currency:
 *                 type: string
 *                 default: INR
 *               userId:
 *                 type: string
 *               planId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Transaction created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/create",
    authMiddleware,
    controller.create
);

/**
 * @swagger
 * /api/v1/paymenttransaction/createorder:
 *   post:
 *     summary: Create a payment transaction for an order
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [paymentMethod, amount, userId, orderId]
 *             properties:
 *               paymentMethod:
 *                 type: string
 *               providerConnection:
 *                 type: string
 *                 description: Required for non-demo online payment methods
 *               amount:
 *                 type: number
 *                 description: Amount in paise
 *               currency:
 *                 type: string
 *                 default: INR
 *               userId:
 *                 type: string
 *               orderId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Order transaction created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/createorder",
    authMiddleware,
    controller.createOrderTransaction
);

/**
 * @swagger
 * /api/v1/paymenttransaction/createbooking:
 *   post:
 *     summary: Create a payment transaction for a personal shopper booking
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [paymentMethod, bookingId]
 *             properties:
 *               paymentMethod:
 *                 type: string
 *               providerConnection:
 *                 type: string
 *               bookingId:
 *                 type: string
 *               currency:
 *                 type: string
 *                 default: INR
 *               userId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Booking transaction created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/createbooking",
    authMiddleware,
    controller.createBookingTransaction
);

/**
 * @swagger
 * /api/v1/paymenttransaction/verifybooking:
 *   post:
 *     summary: Verify a personal shopper booking payment
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transactionId, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               transactionId:
 *                 type: string
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Booking payment verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/verifybooking",
    authMiddleware,
    controller.verifyBooking
);

/**
 * @swagger
 * /api/v1/paymenttransaction/createbuyforme:
 *   post:
 *     summary: Create a payment transaction for a Buy For Me request
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [paymentMethod, requestId]
 *             properties:
 *               paymentMethod:
 *                 type: string
 *               providerConnection:
 *                 type: string
 *               requestId:
 *                 type: string
 *               currency:
 *                 type: string
 *                 default: INR
 *               userId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Buy For Me transaction created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/createbuyforme",
    authMiddleware,
    controller.createBuyForMeTransaction
);

/**
 * @swagger
 * /api/v1/paymenttransaction/verifybuyforme:
 *   post:
 *     summary: Verify a Buy For Me payment
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transactionId, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               transactionId:
 *                 type: string
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Buy For Me payment verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/verifybuyforme",
    authMiddleware,
    controller.verifyBuyForMe
);

/**
 * @swagger
 * /api/v1/paymenttransaction/createmanualdelivery:
 *   post:
 *     summary: Create a payment transaction for a manual delivery
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [manualDeliveryId]
 *             properties:
 *               manualDeliveryId:
 *                 type: string
 *               paymentMethod:
 *                 type: string
 *               providerConnection:
 *                 type: string
 *               currency:
 *                 type: string
 *                 default: INR
 *               userId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Manual delivery transaction created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/createmanualdelivery",
    authMiddleware,
    controller.createManualDeliveryTransaction
);

/**
 * @swagger
 * /api/v1/paymenttransaction/verifymanualdelivery:
 *   post:
 *     summary: Verify a manual delivery payment
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transactionId]
 *             properties:
 *               transactionId:
 *                 type: string
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Manual delivery payment verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post(
    "/verifymanualdelivery",
    authMiddleware,
    controller.verifyManualDelivery
);

/**
 * @swagger
 * /api/v1/paymenttransaction/getall:
 *   get:
 *     summary: Get all payment transactions
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Transactions fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/ServerError"
 */
paymentTransactionsRoutes.get("/getall", authMiddleware, controller.getAll);

/**
 * @swagger
 * /api/v1/paymenttransaction/verify:
 *   post:
 *     summary: Verify a generic payment transaction
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transactionId, razorpay_order_id, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               transactionId:
 *                 type: string
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payment verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post("/verify", authMiddleware, controller.verify);

/**
 * @swagger
 * /api/v1/paymenttransaction/verifyorder:
 *   post:
 *     summary: Verify an order payment transaction
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transactionId]
 *             properties:
 *               transactionId:
 *                 type: string
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Order payment verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.post("/verifyorder", authMiddleware, controller.verifyOrder);

/**
 * @swagger
 * /api/v1/paymenttransaction/get/{id}:
 *   get:
 *     summary: Get payment transaction by ID
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Transaction fetched successfully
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
paymentTransactionsRoutes.get("/get/:id", authMiddleware, controller.getById);

/**
 * @swagger
 * /api/v1/paymenttransaction/success/{id}:
 *   put:
 *     summary: Mark payment transaction as successful
 *     tags: [Payment Transactions]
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
 *               externalPaymentId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payment marked as success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.put("/success/:id", authMiddleware, controller.success);

/**
 * @swagger
 * /api/v1/paymenttransaction/failed/{id}:
 *   put:
 *     summary: Mark payment transaction as failed
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Payment marked as failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.put("/failed/:id", authMiddleware, controller.failed);

/**
 * @swagger
 * /api/v1/paymenttransaction/cancel/{id}:
 *   put:
 *     summary: Cancel a payment transaction
 *     tags: [Payment Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/IdPathParam"
 *     responses:
 *       200:
 *         description: Payment cancelled
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
paymentTransactionsRoutes.put("/cancel/:id", authMiddleware, controller.cancel);

export default paymentTransactionsRoutes;