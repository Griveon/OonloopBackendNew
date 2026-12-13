import Razorpay from "razorpay";
import crypto from "crypto";

import { PaymentTransactionRepository } from "../repositories/paymenttransaction.repository.js";
import { PaymentMethodModel } from "../../paymentmethod/models/paymentmethod.model.js";
import { ProviderConnectionModel } from "../../providerconnection/models/providerconnection.model.js";
import { VendorSubscriptionService } from "../../vendorsubscription/services/vendorsubscription.service.js";
import { VendorProfileModel } from "../../vendorprofile/models/vendorprofile.model.js";
import { OrderVendorModel } from "../../vendororder/models/vendororder.model.js";
import { FirebaseTokenService } from "../../notification/services/firebasetoken.service.js";
import {
    NOTIFICATION_CHANNELS,
    NOTIFICATION_CLICK_ACTIONS,
    NOTIFICATION_SOUNDS,
} from "../../notification/constants/notification-sound.constants.js";
import mongoose from "mongoose";
import { CartModel } from "../../cart/models/cart.model.js";
import { recordOrderSales } from "../../order/services/ordersales.service.js";
import { UserModel } from "../../user/models/user.model.js";
import { ManualDeliveryNotificationService } from "../../manualdelivery/services/manualdelivery-notification.service.js";
import { calculateManualDeliveryPricing } from "../../manualdelivery/constants/manualdelivery.constants.js";
import type { PaymentCaptureMetadata } from "../repositories/paymenttransaction.repository.js";

const SUPPORTED_WEBHOOK_EVENTS = new Set([
    "payment.authorized",
    "payment.captured",
    "payment.failed",
    "payment.pending",
    "payment.updated",
    "order.paid",
]);

export class PaymentTransactionService {
    private repo: PaymentTransactionRepository;
    private subscriptionService: VendorSubscriptionService;
    private firebaseTokenService: FirebaseTokenService;
    private manualDeliveryNotificationService: ManualDeliveryNotificationService;
    private inFlightLocks = new Map<string, Promise<any>>();

    constructor() {
        this.repo = new PaymentTransactionRepository();
        this.subscriptionService = new VendorSubscriptionService();
        this.firebaseTokenService = new FirebaseTokenService();
        this.manualDeliveryNotificationService = new ManualDeliveryNotificationService();
    }

    protected createRazorpayClient(keyId: string, keySecret: string): any {
        return new Razorpay({
            key_id: keyId,
            key_secret: keySecret,
        });
    }

    private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
        const existing = this.inFlightLocks.get(key);
        if (existing) {
            return (await existing) as T;
        }
        const promise = fn().finally(() => {
            if (this.inFlightLocks.get(key) === promise) {
                this.inFlightLocks.delete(key);
            }
        });
        this.inFlightLocks.set(key, promise);
        return await promise;
    }

    private async runInOptionalTransaction<T>(
        fn: (session?: mongoose.ClientSession) => Promise<T>
    ): Promise<T> {
        const topologyType = (
            mongoose.connection as any
        )?.getClient?.()?.topology?.description?.type;

        // Standalone ("Single") MongoDB deployments do not support multi-document
        // transactions or retryable writes; fall back to atomic conditional updates.
        if (!topologyType || topologyType === "Single" || topologyType === "Unknown") {
            return await fn(undefined);
        }

        let session: mongoose.ClientSession | undefined;
        try {
            session = await mongoose.startSession();
            let result!: T;
            await session.withTransaction(async () => {
                result = await fn(session);
            });
            return result;
        } catch (error: any) {
            const msg = String(error?.message || "");
            const isUnsupportedTxn =
                msg.includes("Transaction numbers are only allowed on a replica set") ||
                msg.includes("transactions are not supported") ||
                msg.includes("does not support retryable writes") ||
                msg.includes("retryWrites=false") ||
                error?.code === 20;
            if (isUnsupportedTxn) {
                return await fn(undefined);
            }
            throw error;
        } finally {
            if (session) {
                await session.endSession().catch(() => {});
            }
        }
    }

    async createTransaction(data: any) {
        const { paymentMethod, providerConnection, amount, currency, userId, planId } = data;

        if (!paymentMethod || !providerConnection || !amount || !userId) {
            throw new Error("Missing required fields");
        }

        if (amount <= 0) {
            throw new Error("Invalid amount");
        }

        const method = await PaymentMethodModel.findById(paymentMethod);

        if (!method || method.isDeleted || !method.isActive) {
            throw new Error("Invalid payment method");
        }

        if (method.type !== "online") {
            throw new Error("Only online payments allowed");
        }

        const provider = await ProviderConnectionModel.findById(providerConnection);

        if (!provider || provider.isDeleted || !provider.isActive) {
            throw new Error("Invalid provider connection");
        }

        if (provider.provider !== "razorpay") {
            throw new Error("Unsupported provider");
        }

        const keyIdEncrypted = provider.credentials.get("keyId");
        const keySecretEncrypted = provider.credentials.get("keySecret");

        if (!keyIdEncrypted || !keySecretEncrypted) {
            throw new Error("Payment provider credentials not configured properly");
        }

        const keyId = provider.decryptValue(keyIdEncrypted);
        const keySecret = provider.decryptValue(keySecretEncrypted);

        const razorpay = new Razorpay({
            key_id: keyId,
            key_secret: keySecret,
        });

        const amountInPaise = amount;
        const amountInRupee = amountInPaise / 100;

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: currency || "INR",
            receipt: `txn_${Date.now()}`,
        });

        const transaction = await this.repo.create({
            paymentMethod,
            providerConnection,
            amount: amountInRupee,
            currency: currency || "INR",
            externalOrderId: order.id,
            status: "pending",
            metadata: {
                userId,
                planId,
            },
        });

        return {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId,
            transactionId: transaction._id,
        };
    }

    async createOrderTransaction(data: any) {
        const { paymentMethod, providerConnection, amount, currency, userId, orderId } = data;

        // orderId required (both real + demo need it); providerConnection is
        // validated later so the demo path (no gateway) can skip it.
        if (!paymentMethod || !amount || !userId || !orderId) {
            throw new Error("Missing required fields");
        }

        if (amount <= 0) {
            throw new Error("Invalid amount");
        }

        const method = await PaymentMethodModel.findById(paymentMethod);

        if (!method || method.isDeleted || !method.isActive) {
            throw new Error("Invalid payment method");
        }

        // ----- DEV-ONLY demo payment: no gateway; confirmed at /verifyorder -----
        if ((method as any).isDemo) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const stamp = Date.now();
            const txn = await this.repo.create({
                paymentMethod,
                amount: amount / 100,
                currency: currency || "INR",
                externalOrderId: `DEMO-${stamp}`,
                status: "pending",
                metadata: { userId, orderId, demo: true },
            });
            return {
                orderId: `DEMO-${stamp}`,
                amount,
                currency: currency || "INR",
                key: "demo",
                transactionId: txn._id,
                demo: true,
            };
        }

        if (!providerConnection) {
            throw new Error("Missing required fields");
        }

        if (method.type !== "online") {
            throw new Error("Only online payments allowed");
        }

        const provider = await ProviderConnectionModel.findById(providerConnection);

        if (!provider || provider.isDeleted || !provider.isActive) {
            throw new Error("Invalid provider connection");
        }

        if (provider.provider !== "razorpay") {
            throw new Error("Unsupported provider");
        }

        const keyIdEncrypted = provider.credentials.get("keyId");
        const keySecretEncrypted = provider.credentials.get("keySecret");

        if (!keyIdEncrypted || !keySecretEncrypted) {
            throw new Error("Payment provider credentials not configured properly");
        }

        const keyId = provider.decryptValue(keyIdEncrypted);
        const keySecret = provider.decryptValue(keySecretEncrypted);

        const razorpay = new Razorpay({
            key_id: keyId,
            key_secret: keySecret,
        });

        const amountInPaise = amount;
        const amountInRupee = amountInPaise / 100;

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: currency || "INR",
            receipt: `txn_${Date.now()}`,
        });

        const transaction = await this.repo.create({
            paymentMethod,
            providerConnection,
            amount: amountInRupee,
            currency: currency || "INR",
            externalOrderId: order.id,
            status: "pending",
            metadata: {
                userId,
                orderId,
            },
        });

        return {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId,
            transactionId: transaction._id,
        };
    }

    async createBookingTransaction(data: any) {
        const { paymentMethod, providerConnection, userId, bookingId, currency } = data;

        if (!paymentMethod || !userId || !bookingId) {
            throw new Error("Missing required fields");
        }

        // Amount is derived from the booking (server-authoritative — not client-sent).
        const booking = await this.repo.findBookingById(bookingId);
        if (!booking) throw new Error("Booking not found");
        if (booking.paymentStatus === "paid") {
            throw new Error("Booking already paid");
        }

        const feeRupees = booking.estimate?.shopperFee;
        if (!feeRupees || feeRupees <= 0) {
            throw new Error("Invalid booking fee");
        }
        const amountInPaise = Math.round(feeRupees * 100);

        const method = await PaymentMethodModel.findById(paymentMethod);
        if (!method || method.isDeleted || !method.isActive) {
            throw new Error("Invalid payment method");
        }

        // ----- DEV-ONLY demo payment: no gateway; confirmed at /verifybooking -----
        if ((method as any).isDemo) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const stamp = Date.now();
            const txn = await this.repo.create({
                paymentMethod,
                amount: amountInPaise / 100,
                currency: currency || "INR",
                externalOrderId: `DEMO-${stamp}`,
                status: "pending",
                metadata: { userId, bookingId, type: "personal_shopper", demo: true },
            });

            // Same shape as a real createbooking so the app's flow is unchanged;
            // it then calls /verifybooking (with placeholder values) to confirm.
            return {
                orderId: `DEMO-${stamp}`,
                amount: amountInPaise,
                currency: currency || "INR",
                key: "demo",
                transactionId: txn._id,
                demo: true,
            };
        }

        if (!providerConnection) {
            throw new Error("Missing required fields");
        }
        if (method.type !== "online") {
            throw new Error("Only online payments allowed");
        }

        const provider = await ProviderConnectionModel.findById(providerConnection);
        if (!provider || provider.isDeleted || !provider.isActive) {
            throw new Error("Invalid provider connection");
        }
        if (provider.provider !== "razorpay") {
            throw new Error("Unsupported provider");
        }

        const keyIdEncrypted = provider.credentials.get("keyId");
        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keyIdEncrypted || !keySecretEncrypted) {
            throw new Error("Payment provider credentials not configured properly");
        }

        const keyId = provider.decryptValue(keyIdEncrypted);
        const keySecret = provider.decryptValue(keySecretEncrypted);

        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: currency || "INR",
            receipt: `psb_${Date.now()}`,
        });

        const transaction = await this.repo.create({
            paymentMethod,
            providerConnection,
            amount: amountInPaise / 100,
            currency: currency || "INR",
            externalOrderId: order.id,
            status: "pending",
            metadata: {
                userId,
                bookingId,
                type: "personal_shopper",
            },
        });

        return {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId,
            transactionId: transaction._id,
        };
    }

    async createBuyForMeTransaction(data: any) {
        const { paymentMethod, providerConnection, userId, requestId, currency } = data;
        if (!paymentMethod || !userId || !requestId) {
            throw new Error("Missing required fields");
        }

        const request = await this.repo.findBuyForMeById(requestId);
        if (!request) throw new Error("Request not found");
        if (request.paymentStatus === "paid") throw new Error("Request already paid");

        const totalRupees = request.totalPayable;
        if (!totalRupees || totalRupees <= 0) throw new Error("Invalid payable amount");
        const amountInPaise = Math.round(totalRupees * 100);

        const method = await PaymentMethodModel.findById(paymentMethod);
        if (!method || method.isDeleted || !method.isActive) {
            throw new Error("Invalid payment method");
        }

        // DEV-ONLY demo payment
        if ((method as any).isDemo) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const stamp = Date.now();
            const txn = await this.repo.create({
                paymentMethod,
                amount: amountInPaise / 100,
                currency: currency || "INR",
                externalOrderId: `DEMO-${stamp}`,
                status: "pending",
                metadata: { userId, requestId, type: "buyforme", demo: true },
            });
            return {
                orderId: `DEMO-${stamp}`,
                amount: amountInPaise,
                currency: currency || "INR",
                key: "demo",
                transactionId: txn._id,
                demo: true,
            };
        }

        if (!providerConnection) throw new Error("Missing required fields");
        if (method.type !== "online") throw new Error("Only online payments allowed");

        const provider = await ProviderConnectionModel.findById(providerConnection);
        if (!provider || provider.isDeleted || !provider.isActive) {
            throw new Error("Invalid provider connection");
        }
        if (provider.provider !== "razorpay") throw new Error("Unsupported provider");

        const keyIdEncrypted = provider.credentials.get("keyId");
        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keyIdEncrypted || !keySecretEncrypted) {
            throw new Error("Payment provider credentials not configured properly");
        }
        const keyId = provider.decryptValue(keyIdEncrypted);
        const keySecret = provider.decryptValue(keySecretEncrypted);
        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: currency || "INR",
            receipt: `bfm_${Date.now()}`,
        });
        const transaction = await this.repo.create({
            paymentMethod,
            providerConnection,
            amount: amountInPaise / 100,
            currency: currency || "INR",
            externalOrderId: order.id,
            status: "pending",
            metadata: { userId, requestId, type: "buyforme" },
        });
        return {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId,
            transactionId: transaction._id,
        };
    }

    async verifyBuyForMePayment(data: any) {
        const { transactionId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = data;
        if (!transactionId || !razorpay_payment_id || !razorpay_signature) {
            throw new Error("Missing payment verification fields");
        }

        const transaction = await this.repo.findById(transactionId);
        if (!transaction) throw new Error("Transaction not found");
        if (transaction.status === "success") throw new Error("Transaction already completed");

        const finish = async (requestId: string) => {
            const request = await this.repo.findBuyForMeById(requestId);
            if (!request) throw new Error("Request not found");
            await this.repo.markSuccess(transactionId, razorpay_payment_id || `DEMO-PAY-${Date.now()}`);
            await this.repo.markBuyForMePaid(requestId, transactionId);
            // open the request to shoppers
            const { BuyForMeService } = await import("../../buyforme/services/buyforme.service.js");
            await new BuyForMeService().onPaid(requestId);
            return { success: true, message: "Payment verified & request confirmed", requestId: request._id };
        };

        // demo transaction
        if ((transaction.metadata as any)?.demo === true) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") throw new Error("Demo payment is not enabled");
            const { requestId } = transaction.metadata || {};
            if (!requestId) throw new Error("Missing transaction metadata");
            return finish(requestId);
        }

        // real signature verification
        if (transaction.externalOrderId !== razorpay_order_id) {
            await this.repo.markFailed(transactionId);
            throw new Error("Order ID mismatch");
        }
        const provider = await ProviderConnectionModel.findById(transaction.providerConnection);
        if (!provider) throw new Error("Provider not found");
        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keySecretEncrypted) throw new Error("Key secret missing");
        const keySecret = provider.decryptValue(keySecretEncrypted);
        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expected = crypto.createHmac("sha256", keySecret).update(body).digest("hex");
        if (expected !== razorpay_signature) {
            await this.repo.markFailed(transactionId);
            throw new Error("Invalid payment signature");
        }
        const { requestId } = transaction.metadata || {};
        if (!requestId) throw new Error("Missing transaction metadata");
        return finish(requestId);
    }

    async verifyBookingPayment(data: any) {
        const {
            transactionId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
        } = data;

        if (!transactionId || !razorpay_payment_id || !razorpay_signature) {
            throw new Error("Missing payment verification fields");
        }

        const transaction = await this.repo.findById(transactionId);
        if (!transaction) throw new Error("Transaction not found");
        if (transaction.status === "success") {
            throw new Error("Transaction already completed");
        }

        // ----- DEV-ONLY demo: confirm without signature check -----
        // Only a transaction that was itself created as a demo can be confirmed
        // this way, so real transactions can't be confirmed with placeholder values.
        if ((transaction.metadata as any)?.demo === true) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const { bookingId: demoBookingId } = transaction.metadata || {};
            if (!demoBookingId) throw new Error("Missing transaction metadata");
            const demoBooking = await this.repo.findBookingById(demoBookingId);
            if (!demoBooking) throw new Error("Booking not found");

            await this.repo.markSuccess(transactionId, razorpay_payment_id || `DEMO-PAY-${Date.now()}`);
            await this.repo.markBookingPaid(demoBookingId, transactionId);

            return {
                success: true,
                message: "Payment verified & booking confirmed",
                bookingId: demoBooking._id,
            };
        }

        if (transaction.externalOrderId !== razorpay_order_id) {
            await this.repo.markFailed(transactionId);
            throw new Error("Order ID mismatch");
        }

        const provider = await ProviderConnectionModel.findById(transaction.providerConnection);
        if (!provider) throw new Error("Provider not found");

        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keySecretEncrypted) throw new Error("Key secret missing");

        const keySecret = provider.decryptValue(keySecretEncrypted);

        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac("sha256", keySecret)
            .update(body)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            await this.repo.markFailed(transactionId);
            throw new Error("Invalid payment signature");
        }

        const { bookingId } = transaction.metadata || {};
        if (!bookingId) throw new Error("Missing transaction metadata");

        const booking = await this.repo.findBookingById(bookingId);
        if (!booking) throw new Error("Booking not found");

        await this.repo.markSuccess(transactionId, razorpay_payment_id);
        await this.repo.markBookingPaid(bookingId, transactionId);

        return {
            success: true,
            message: "Payment verified & booking confirmed",
            bookingId: booking._id,
        };
    }

    async createPreorderTransaction(data: any) {
        const { paymentMethod, providerConnection, userId, preorderId, currency } = data;

        if (!paymentMethod || !userId || !preorderId) {
            throw new Error("Missing required fields");
        }

        // Amount is derived from the preorder (server-authoritative).
        const preorder: any = await this.repo.findPreorderById(preorderId);
        if (!preorder) throw new Error("Preorder not found");
        if (preorder.paymentStatus === "success") {
            throw new Error("Preorder already paid");
        }
        // Only the preorder's owner can pay for it.
        if (preorder.user?.toString() !== userId) {
            throw new Error("Not allowed");
        }

        const totalRupees = Number(preorder.totalAmount);
        if (!totalRupees || totalRupees <= 0) {
            throw new Error("Invalid preorder amount");
        }
        const amountInPaise = Math.round(totalRupees * 100);

        const method = await PaymentMethodModel.findById(paymentMethod);
        if (!method || method.isDeleted || !method.isActive) {
            throw new Error("Invalid payment method");
        }

        // ----- DEV-ONLY demo payment: no gateway; confirmed at /verifypreorder -----
        if ((method as any).isDemo) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const stamp = Date.now();
            const txn = await this.repo.create({
                paymentMethod,
                amount: amountInPaise / 100,
                currency: currency || "INR",
                externalOrderId: `DEMO-${stamp}`,
                status: "pending",
                metadata: { userId, preorderId, type: "preorder", demo: true },
            });
            return {
                orderId: `DEMO-${stamp}`,
                amount: amountInPaise,
                currency: currency || "INR",
                key: "demo",
                transactionId: txn._id,
                demo: true,
            };
        }

        if (!providerConnection) {
            throw new Error("Missing required fields");
        }
        if (method.type !== "online") {
            throw new Error("Only online payments allowed");
        }

        const provider = await ProviderConnectionModel.findById(providerConnection);
        if (!provider || provider.isDeleted || !provider.isActive) {
            throw new Error("Invalid provider connection");
        }
        if (provider.provider !== "razorpay") {
            throw new Error("Unsupported provider");
        }

        const keyIdEncrypted = provider.credentials.get("keyId");
        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keyIdEncrypted || !keySecretEncrypted) {
            throw new Error("Payment provider credentials not configured properly");
        }

        const keyId = provider.decryptValue(keyIdEncrypted);
        const keySecret = provider.decryptValue(keySecretEncrypted);

        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: currency || "INR",
            receipt: `pre_${Date.now()}`,
        });

        const transaction = await this.repo.create({
            paymentMethod,
            providerConnection,
            amount: amountInPaise / 100,
            currency: currency || "INR",
            externalOrderId: order.id,
            status: "pending",
            metadata: {
                userId,
                preorderId,
                type: "preorder",
            },
        });

        return {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId,
            transactionId: transaction._id,
        };
    }

    async verifyPreorderPayment(data: any) {
        const {
            transactionId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
        } = data;

        if (!transactionId || !razorpay_payment_id || !razorpay_signature) {
            throw new Error("Missing payment verification fields");
        }

        const transaction = await this.repo.findById(transactionId);
        if (!transaction) throw new Error("Transaction not found");
        if (transaction.status === "success") {
            throw new Error("Transaction already completed");
        }

        // ----- DEV-ONLY demo: confirm without signature check -----
        if ((transaction.metadata as any)?.demo === true) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const { preorderId: demoPreorderId } = transaction.metadata || {};
            if (!demoPreorderId) throw new Error("Missing transaction metadata");
            const demoPreorder = await this.repo.findPreorderById(demoPreorderId);
            if (!demoPreorder) throw new Error("Preorder not found");

            await this.repo.markSuccess(transactionId, razorpay_payment_id || `DEMO-PAY-${Date.now()}`);
            await this.repo.markPreorderPaid(demoPreorderId, transactionId);

            return {
                success: true,
                message: "Payment verified & preorder confirmed",
                preorderId: demoPreorder._id,
            };
        }

        if (transaction.externalOrderId !== razorpay_order_id) {
            await this.repo.markFailed(transactionId);
            throw new Error("Order ID mismatch");
        }

        const provider = await ProviderConnectionModel.findById(transaction.providerConnection);
        if (!provider) throw new Error("Provider not found");

        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keySecretEncrypted) throw new Error("Key secret missing");

        const keySecret = provider.decryptValue(keySecretEncrypted);

        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac("sha256", keySecret)
            .update(body)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            await this.repo.markFailed(transactionId);
            throw new Error("Invalid payment signature");
        }

        const { preorderId } = transaction.metadata || {};
        if (!preorderId) throw new Error("Missing transaction metadata");

        const preorder = await this.repo.findPreorderById(preorderId);
        if (!preorder) throw new Error("Preorder not found");

        await this.repo.markSuccess(transactionId, razorpay_payment_id);
        await this.repo.markPreorderPaid(preorderId, transactionId);

        return {
            success: true,
            message: "Payment verified & preorder confirmed",
            preorderId: preorder._id,
        };
    }

    async createManualDeliveryTransaction(data: any) {
        const {
            paymentMethod,
            providerConnection,
            manualDeliveryId,
            currency,
            userId,
        } = data;

        if (!manualDeliveryId || !userId) {
            throw new Error("Missing required fields: manualDeliveryId and userId are required");
        }

        const delivery: any = await this.repo.findManualDeliveryById(manualDeliveryId);
        if (!delivery) {
            throw new Error("Manual delivery not found");
        }

        if (delivery.paymentStatus === "paid") {
            throw new Error("Manual delivery already paid");
        }

        // Authorize: vendor owner or admin
        const isOwner = delivery.vendor?.toString() === userId.toString();
        const user = await UserModel.findById(userId);
        const isAdmin =
            user?.role === "admin" ||
            (Array.isArray((user as any)?.roles) && (user as any)?.roles.includes("admin"));

        if (!isOwner && !isAdmin) {
            throw new Error("Not authorized to pay for this manual delivery");
        }

        // Server-authoritative amount from distance-based pricing
        let totalRupees = Number(delivery.pricing?.totalAmount || 0);
        if (!totalRupees || totalRupees <= 0) {
            const pricing = calculateManualDeliveryPricing(delivery.distance?.valueKm);
            delivery.pricing = pricing;
            totalRupees = pricing.totalAmount;
            await delivery.save();
        }

        const amountInPaise = Math.round(totalRupees * 100);
        if (amountInPaise <= 0) {
            throw new Error("Invalid manual delivery payable amount");
        }

        // Resolve PaymentMethod
        let method: any = null;
        if (paymentMethod) {
            method = await PaymentMethodModel.findById(paymentMethod);
        } else {
            method = await PaymentMethodModel.findOne({
                type: "online",
                isActive: true,
                isDeleted: false,
            });
        }

        if (!method || method.isDeleted || !method.isActive) {
            throw new Error("Invalid payment method");
        }

        // ----- DEV-ONLY demo payment: no gateway; confirmed at /verifymanualdelivery -----
        if ((method as any).isDemo) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }
            const stamp = Date.now();
            const txn = await this.repo.create({
                paymentMethod: method._id,
                amount: amountInPaise / 100,
                currency: currency || "INR",
                externalOrderId: `DEMO-${stamp}`,
                status: "pending",
                metadata: {
                    userId,
                    manualDeliveryId,
                    type: "manual_delivery",
                    demo: true,
                },
            });

            return {
                orderId: `DEMO-${stamp}`,
                amount: amountInPaise,
                currency: currency || "INR",
                key: "demo",
                transactionId: txn._id,
                demo: true,
            };
        }

        if (method.type !== "online") {
            throw new Error("Only online payments allowed");
        }

        // Resolve ProviderConnection
        let provider: any = null;
        if (providerConnection) {
            provider = await ProviderConnectionModel.findById(providerConnection);
        } else {
            provider = await ProviderConnectionModel.findOne({
                provider: "razorpay",
                isActive: true,
                isDeleted: false,
            });
        }

        if (!provider || provider.isDeleted || !provider.isActive) {
            throw new Error("Invalid provider connection");
        }

        if (provider.provider !== "razorpay") {
            throw new Error("Unsupported provider");
        }

        const keyIdEncrypted = provider.credentials.get("keyId");
        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keyIdEncrypted || !keySecretEncrypted) {
            throw new Error("Payment provider credentials not configured properly");
        }

        const keyId = provider.decryptValue(keyIdEncrypted);
        const keySecret = provider.decryptValue(keySecretEncrypted);

        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: currency || "INR",
            receipt: `mdel_${Date.now()}`,
        });

        const transaction = await this.repo.create({
            paymentMethod: method._id,
            providerConnection: provider._id,
            amount: amountInPaise / 100,
            currency: currency || "INR",
            externalOrderId: order.id,
            status: "pending",
            metadata: {
                userId,
                manualDeliveryId,
                type: "manual_delivery",
            },
        });

        return {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: keyId,
            transactionId: transaction._id,
        };
    }

    async verifyManualDeliveryPayment(data: any) {
        const {
            transactionId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
        } = data;

        if (!transactionId) {
            throw new Error("Missing payment verification fields: transactionId is required");
        }

        const transaction: any = await this.repo.findById(transactionId);
        if (!transaction) {
            throw new Error("Transaction not found");
        }

        if (transaction.status === "success") {
            const { manualDeliveryId } = transaction.metadata || {};
            return {
                success: true,
                alreadyProcessed: true,
                message: "Manual delivery payment already verified",
                deliveryId: manualDeliveryId,
            };
        }

        const { manualDeliveryId } = transaction.metadata || {};
        if (!manualDeliveryId) {
            throw new Error("Missing transaction metadata: manualDeliveryId");
        }

        const delivery: any = await this.repo.findManualDeliveryById(manualDeliveryId);
        if (!delivery) {
            throw new Error("Manual delivery not found");
        }

        // ----- DEV-ONLY demo: confirm without signature check -----
        if ((transaction.metadata as any)?.demo === true) {
            if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                throw new Error("Demo payment is not enabled");
            }

            const demoPaymentId = razorpay_payment_id || `DEMO-PAY-${Date.now()}`;
            await this.repo.markSuccess(transactionId, demoPaymentId);
            const updatedDelivery: any = await this.repo.markManualDeliveryPaid(
                manualDeliveryId,
                transactionId,
                transaction.paymentMethod
            );

            // Broadcast notification to available drivers
            void this.manualDeliveryNotificationService.notifyDriversNewAvailableDelivery(
                updatedDelivery || delivery
            );

            return {
                success: true,
                message: "Payment verified & manual delivery confirmed",
                deliveryId: delivery._id,
            };
        }

        if (!razorpay_payment_id || !razorpay_signature) {
            throw new Error("Missing payment verification fields");
        }

        if (transaction.externalOrderId !== razorpay_order_id) {
            await this.repo.markFailed(transactionId);
            throw new Error("Order ID mismatch");
        }

        const provider = await ProviderConnectionModel.findById(transaction.providerConnection);
        if (!provider) {
            throw new Error("Provider not found");
        }

        const keySecretEncrypted = provider.credentials.get("keySecret");
        if (!keySecretEncrypted) {
            throw new Error("Key secret missing");
        }

        const keySecret = provider.decryptValue(keySecretEncrypted);

        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac("sha256", keySecret)
            .update(body)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            await this.repo.markFailed(transactionId);
            throw new Error("Invalid payment signature");
        }

        await this.repo.markSuccess(transactionId, razorpay_payment_id);
        const updatedDelivery: any = await this.repo.markManualDeliveryPaid(
            manualDeliveryId,
            transactionId,
            transaction.paymentMethod
        );

        // Broadcast notification to available drivers
        void this.manualDeliveryNotificationService.notifyDriversNewAvailableDelivery(
            updatedDelivery || delivery
        );

        return {
            success: true,
            message: "Payment verified & manual delivery confirmed",
            deliveryId: delivery._id,
        };
    }

    async verifyPayment(data: any) {
        const {
            transactionId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
        } = data;

        if (
            !transactionId ||
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        ) {
            throw new Error("Missing payment verification fields");
        }

        const transaction = await this.repo.findById(transactionId);

        if (!transaction) {
            throw new Error("Transaction not found");
        }

        if (transaction.status === "success") {
            throw new Error("Transaction already completed");
        }

        if (transaction.externalOrderId !== razorpay_order_id) {
            await this.repo.markFailed(transactionId);
            throw new Error("Order ID mismatch");
        }

        const provider = await ProviderConnectionModel.findById(transaction.providerConnection);

        if (!provider) {
            throw new Error("Provider not found");
        }

        const keySecretEncrypted = provider.credentials.get("keySecret");

        if (!keySecretEncrypted) {
            throw new Error("Key secret missing");
        }

        const keySecret = provider.decryptValue(keySecretEncrypted);

        const body = `${razorpay_order_id}|${razorpay_payment_id}`;

        const expectedSignature = crypto
            .createHmac("sha256", keySecret)
            .update(body)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            await this.repo.markFailed(transactionId);
            throw new Error("Invalid payment signature");
        }

        const { userId, planId } = transaction.metadata || {};

        if (!userId || !planId) {
            throw new Error("Missing transaction metadata");
        }

        const vendor = await VendorProfileModel.findOne({ user: userId });

        if (!vendor) {
            throw new Error("Vendor not found for this user");
        }

        await this.repo.markSuccess(transactionId, razorpay_payment_id);

        const subscription = await this.subscriptionService.createSubscription({
            vendor: vendor._id,
            user: userId,
            plan: planId,
            billingCycle: "monthly",
            paymentTransactionId: transactionId,
            externalPaymentId: razorpay_payment_id,
        });

        await this.subscriptionService.activate(subscription._id);

        return {
            success: true,
            message: "Payment verified & subscription activated",
        };
    }

    async removeOrderedItemsFromCart(
        userId: string | mongoose.Types.ObjectId,
        orderItems: any[]
    ) {
        if (!userId || !Array.isArray(orderItems) || orderItems.length === 0) {
            return;
        }

        const conditions = orderItems
            .filter((item) => item?.product)
            .map((item) => {
                const condition: any = {
                    product: new mongoose.Types.ObjectId(
                        item.product.toString()
                    ),
                };

                // If the order item has a variant, match that exact variant.
                if (item.variant) {
                    condition.variant = new mongoose.Types.ObjectId(
                        item.variant.toString()
                    );
                } else {
                    // Product without variant
                    condition.$or = [
                        { variant: null },
                        { variant: { $exists: false } },
                    ];
                }

                return condition;
            });

        if (conditions.length === 0) {
            return;
        }

        await CartModel.updateOne(
            {
                user: new mongoose.Types.ObjectId(userId.toString()),
            },
            {
                $pull: {
                    items: {
                        $or: conditions,
                    },
                },
            }
        );

        // Recalculate cart totals after removing purchased items.
        const cart = await CartModel.findOne({
            user: new mongoose.Types.ObjectId(userId.toString()),
        });

        if (!cart) {
            return;
        }

        cart.totalItems = cart.items.reduce(
            (sum, item) => sum + Number(item.quantity || 0),
            0
        );

        cart.subTotal = cart.items.reduce(
            (sum, item) =>
                sum + Number(item.customerSellingPrice ?? item.price ?? 0) * Number(item.quantity || 0),
            0
        );

        cart.totalGST = cart.items.reduce(
            (sum, item) => sum + Number(item.gstAmount || 0),
            0
        );

        cart.grandTotal = cart.subTotal + cart.totalGST;

        await cart.save();
    }

    private async finalizeOrderPayment(
        transaction: any,
        razorpayPaymentId: string,
        captureMeta?: PaymentCaptureMetadata
    ) {
        const { orderId, userId } = transaction.metadata || {};

        if (!orderId || !userId) {
            throw new Error("Missing transaction metadata");
        }

        const orderBefore: any = await this.repo.findOrderById(orderId);

        if (!orderBefore) {
            throw new Error("Order not found");
        }

        // Prevent another payment attempt from overwriting an already-paid order.
        if (
            orderBefore.paymentStatus === "success" &&
            orderBefore.paymentTransaction &&
            orderBefore.paymentTransaction.toString() !== transaction._id.toString()
        ) {
            await this.repo.markSuccess(
                transaction._id.toString(),
                razorpayPaymentId,
                {
                    ...captureMeta,
                    razorpayPaymentStatus: "duplicate_captured",
                }
            );
            return {
                success: true,
                message: "Order already verified by another payment attempt",
                alreadyProcessed: true,
                duplicatePaymentDetected: true,
                orderId: orderBefore._id,
                paymentTransaction: transaction._id,
                razorpayPaymentId,
            };
        }

        const mergedCaptureMeta: PaymentCaptureMetadata = {
            razorpayPaymentId,
            razorpayOrderId:
                captureMeta?.razorpayOrderId || transaction.externalOrderId,
            razorpayPaymentStatus:
                captureMeta?.razorpayPaymentStatus || "captured",
            paymentCapturedAt: captureMeta?.paymentCapturedAt || new Date(),
            ...(captureMeta?.razorpayPaymentMethod
                ? { razorpayPaymentMethod: captureMeta.razorpayPaymentMethod }
                : {}),
            ...(captureMeta?.webhookEventId
                ? { webhookEventId: captureMeta.webhookEventId }
                : {}),
        };

        const { updatedOrder, paymentStatusChanged } =
            await this.runInOptionalTransaction(async (session) => {
                await this.repo.markSuccess(
                    transaction._id.toString(),
                    razorpayPaymentId,
                    mergedCaptureMeta,
                    session
                );

                const paidOrderResult: any = await this.repo.markOrderPaid(
                    orderId.toString(),
                    transaction._id.toString(),
                    mergedCaptureMeta,
                    session
                );

                return {
                    updatedOrder: paidOrderResult?.order,
                    paymentStatusChanged: paidOrderResult?.paymentStatusChanged === true,
                };
            });

        const alreadyProcessed = !paymentStatusChanged;

        // $pull is naturally safe to repeat and keeps the cart correct even if
        // an earlier request updated payment state but failed before cart cleanup.
        await this.removeOrderedItemsFromCart(
            userId,
            orderBefore.items || []
        );

        // Avoid duplicate notifications on normal retries. The repository also
        // prevents duplicate payment tracking-history rows.
        if (paymentStatusChanged) {
            console.info(
                JSON.stringify({
                    event: "order.payment.synchronized",
                    orderId: orderId.toString(),
                    transactionId: transaction._id.toString(),
                    razorpayPaymentId,
                    source: mergedCaptureMeta.webhookEventId ? "webhook" : "frontend_verify",
                })
            );

            void recordOrderSales(orderId.toString()).catch((err) =>
                console.error("Failed to record order sales on payment confirmation:", err)
            );

            void Promise.allSettled([
                this.sendOrderPaidNotificationToVendors(orderId),
                this.sendOrderPaidNotificationToDrivers(orderId),
            ]);
        }

        return {
            success: true,
            message: alreadyProcessed
                ? "Order already verified"
                : "Payment verified & order confirmed",
            alreadyProcessed,
            orderId: updatedOrder?._id || orderBefore._id,
            paymentTransaction: transaction._id,
            razorpayPaymentId,
        };
    }

    async verifyOrderPayment(data: any) {
        const {
            transactionId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
        } = data;

        if (!transactionId) {
            throw new Error("Transaction ID is required");
        }

        return await this.withLock(`tx:${transactionId}`, async () => {
            const transaction: any = await this.repo.findById(transactionId);

            if (!transaction) {
                throw new Error("Transaction not found");
            }

            // ----- DEV-ONLY demo: confirm without Razorpay signature -----
            if ((transaction.metadata as any)?.demo === true) {
                if (process.env.ALLOW_DEMO_PAYMENT !== "true") {
                    throw new Error("Demo payment is not enabled");
                }

                const demoPaymentId =
                    razorpay_payment_id || `DEMO-PAY-${Date.now()}`;

                return await this.finalizeOrderPayment(
                    transaction,
                    demoPaymentId
                );
            }

            if (
                !razorpay_order_id ||
                !razorpay_payment_id ||
                !razorpay_signature
            ) {
                throw new Error("Missing payment verification fields");
            }

            if (transaction.externalOrderId !== razorpay_order_id) {
                await this.repo.markFailed(transactionId, {
                    razorpayOrderId: razorpay_order_id,
                    razorpayPaymentId: razorpay_payment_id,
                    paymentFailureReason: "Razorpay order ID mismatch",
                });
                throw new Error("Razorpay order ID mismatch");
            }

            const { orderId } = transaction.metadata || {};

            if (!orderId) {
                throw new Error("Missing transaction metadata");
            }

            const order: any = await this.repo.findOrderById(orderId);

            if (!order) {
                throw new Error("Order not found");
            }

            // Only return early when BOTH documents are already consistent.
            if (
                transaction.status === "success" &&
                order.paymentStatus === "success"
            ) {
                return {
                    success: true,
                    message: "Order already verified",
                    alreadyProcessed: true,
                    orderId: order._id,
                    paymentTransaction: transaction._id,
                    razorpayPaymentId:
                        transaction.externalPaymentId || razorpay_payment_id,
                };
            }

            const provider: any = await ProviderConnectionModel.findById(
                transaction.providerConnection
            );

            if (!provider || provider.isDeleted || !provider.isActive) {
                throw new Error("Payment provider not available");
            }

            const keyIdEncrypted = provider.credentials.get("keyId");
            const keySecretEncrypted = provider.credentials.get("keySecret");

            if (!keyIdEncrypted || !keySecretEncrypted) {
                throw new Error("Razorpay credentials are missing");
            }

            const keyId = provider.decryptValue(keyIdEncrypted);
            const keySecret = provider.decryptValue(keySecretEncrypted);

            const signatureBody = `${razorpay_order_id}|${razorpay_payment_id}`;
            const expectedSignature = crypto
                .createHmac("sha256", keySecret)
                .update(signatureBody)
                .digest("hex");

            const expectedBuffer = Buffer.from(expectedSignature, "utf8");
            const receivedBuffer = Buffer.from(String(razorpay_signature), "utf8");

            const signatureValid =
                expectedBuffer.length === receivedBuffer.length &&
                crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

            if (!signatureValid) {
                await this.repo.markFailed(transactionId, {
                    razorpayOrderId: razorpay_order_id,
                    razorpayPaymentId: razorpay_payment_id,
                    paymentFailureReason: "Invalid Razorpay payment signature",
                });
                throw new Error("Invalid Razorpay payment signature");
            }

            // Confirm the payment directly with Razorpay instead of trusting only
            // the mobile success callback.
            const razorpay = this.createRazorpayClient(keyId, keySecret);

            let razorpayPayment: any;

            try {
                razorpayPayment = await razorpay.payments.fetch(
                    razorpay_payment_id
                );
            } catch (error: any) {
                console.error(
                    "Razorpay payment fetch failed:",
                    error?.error || error?.message || error
                );
                throw new Error(
                    "Payment was received but confirmation is temporarily unavailable. Please retry verification."
                );
            }

            if (razorpayPayment?.order_id !== razorpay_order_id) {
                await this.repo.markFailed(transactionId, {
                    razorpayOrderId: razorpay_order_id,
                    razorpayPaymentId: razorpay_payment_id,
                    paymentFailureReason: "Payment does not belong to this Razorpay order",
                });
                throw new Error("Payment does not belong to this Razorpay order");
            }

            const expectedAmountInPaise = Math.round(
                Number(transaction.amount || 0) * 100
            );
            const razorpayAmountInPaise = Number(razorpayPayment?.amount || 0);

            if (
                expectedAmountInPaise <= 0 ||
                razorpayAmountInPaise !== expectedAmountInPaise
            ) {
                await this.repo.markFailed(transactionId, {
                    razorpayOrderId: razorpay_order_id,
                    razorpayPaymentId: razorpay_payment_id,
                    paymentFailureReason: "Payment amount mismatch",
                });
                throw new Error("Payment amount mismatch");
            }

            const expectedCurrency = String(
                transaction.currency || "INR"
            ).toUpperCase();
            const razorpayCurrency = String(
                razorpayPayment?.currency || ""
            ).toUpperCase();

            if (razorpayCurrency !== expectedCurrency) {
                await this.repo.markFailed(transactionId, {
                    razorpayOrderId: razorpay_order_id,
                    razorpayPaymentId: razorpay_payment_id,
                    paymentFailureReason: "Payment currency mismatch",
                });
                throw new Error("Payment currency mismatch");
            }

            // Some accounts return an authorized payment before capture. Try to
            // capture it; if auto-capture wins the race, fetch the latest state.
            if (razorpayPayment.status === "authorized") {
                try {
                    razorpayPayment = await razorpay.payments.capture(
                        razorpay_payment_id,
                        expectedAmountInPaise,
                        expectedCurrency
                    );
                } catch {
                    razorpayPayment = await razorpay.payments.fetch(
                        razorpay_payment_id
                    );
                }
            }

            if (razorpayPayment?.status !== "captured") {
                throw new Error(
                    `Payment is not captured yet. Current Razorpay status: ${razorpayPayment?.status || "unknown"}`
                );
            }

            return await this.finalizeOrderPayment(transaction, razorpay_payment_id, {
                razorpayPaymentId: razorpay_payment_id,
                razorpayOrderId: razorpay_order_id,
                razorpayPaymentStatus: razorpayPayment.status,
                razorpayPaymentMethod: razorpayPayment.method,
                paymentCapturedAt: razorpayPayment.created_at
                    ? new Date(razorpayPayment.created_at * 1000)
                    : new Date(),
            });
        });
    }

    private async withRazorpayTimeout<T>(
        promise: Promise<T>,
        timeoutMs = 8000,
        operation = "Razorpay API request"
    ): Promise<T> {
        let timer: NodeJS.Timeout | undefined;
        try {
            return await Promise.race([
                promise,
                new Promise<T>((_, reject) => {
                    timer = setTimeout(() => {
                        reject(new Error(`${operation} timed out after ${timeoutMs}ms`));
                    }, timeoutMs);
                }),
            ]);
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    /**
     * Actively queries Razorpay APIs (`orders.fetchPayments`) to confirm an order payment
     * when mobile checkout is interrupted (e.g., user pressed Android back button during
     * the 5-second countdown, network dropped, or `/verifyorder` callback was never sent).
     */
    async confirmOrderPaymentFromRazorpay(params: {
        transactionId?: string;
        orderId?: string;
        userId?: string;
    }) {
        const { transactionId, orderId, userId } = params;

        if (!transactionId && !orderId) {
            throw new Error("Either transactionId or orderId is required");
        }

        let targetTransaction: any = transactionId
            ? await this.repo.findById(transactionId)
            : null;

        if (transactionId && !targetTransaction) {
            throw new Error("Transaction not found");
        }

        const resolvedOrderId =
            orderId || targetTransaction?.metadata?.orderId?.toString();

        if (!resolvedOrderId) {
            throw new Error("Order ID could not be resolved for transaction");
        }

        const order: any = await this.repo.findOrderById(resolvedOrderId);
        if (!order) {
            throw new Error("Order not found");
        }

        if (userId && order.user?.toString() !== userId.toString()) {
            throw new Error("Not authorized to confirm payment for this order");
        }

        // Gather candidate transactions (explicit transaction or all transactions for orderId)
        const candidateTransactions: any[] = targetTransaction
            ? [targetTransaction]
            : await this.repo.findByOrderId(resolvedOrderId);

        if (!candidateTransactions || candidateTransactions.length === 0) {
            return {
                success: true,
                confirmed: order.paymentStatus === "success",
                alreadyPaid: order.paymentStatus === "success",
                orderId: order._id,
                transactionId: null,
                razorpayOrderId: order.razorpayOrderId || null,
                razorpayPaymentId: order.razorpayPaymentId || null,
                paymentStatus: order.paymentStatus,
                orderStatus: order.status,
                canRetry:
                    order.paymentStatus !== "success" && order.status !== "cancelled",
                message: "No payment transaction found for this order",
            };
        }

        const primaryTx =
            candidateTransactions.find((t) => t.status === "success") ||
            candidateTransactions[0];

        // If order & transaction are already consistent and paid, return immediately
        if (order.paymentStatus === "success" && primaryTx.status === "success") {
            return {
                success: true,
                confirmed: true,
                alreadyPaid: true,
                alreadyProcessed: true,
                source: "database",
                orderId: order._id,
                transactionId: primaryTx._id,
                razorpayOrderId:
                    primaryTx.externalOrderId || order.razorpayOrderId || null,
                razorpayPaymentId:
                    primaryTx.externalPaymentId ||
                    primaryTx.razorpayPaymentId ||
                    order.razorpayPaymentId ||
                    null,
                paymentStatus: "success",
                orderStatus: order.status,
                canRetry: false,
                message: "Order payment already confirmed",
            };
        }

        // Synchronize if any transaction succeeded locally before order was updated
        if (primaryTx.status === "success" && order.paymentStatus !== "success") {
            const finalized = await this.withLock(
                `tx:${primaryTx._id.toString()}`,
                async () =>
                    await this.finalizeOrderPayment(
                        primaryTx,
                        primaryTx.externalPaymentId ||
                            primaryTx.razorpayPaymentId ||
                            `CONFIRMED-${primaryTx._id}`
                    )
            );
            return {
                success: true,
                confirmed: true,
                alreadyPaid: true,
                alreadyProcessed: finalized.alreadyProcessed,
                source: "database",
                orderId: order._id,
                transactionId: primaryTx._id,
                razorpayOrderId: primaryTx.externalOrderId || null,
                razorpayPaymentId: finalized.razorpayPaymentId || null,
                paymentStatus: "success",
                orderStatus: "placed",
                canRetry: false,
                message: "Order payment confirmed and synchronized",
            };
        }

        // Check non-demo pending/authorized/failed transactions against Razorpay API
        for (const tx of candidateTransactions) {
            if ((tx.metadata as any)?.demo === true || !tx.externalOrderId) {
                continue;
            }

            const result = await this.withLock(`tx:${tx._id.toString()}`, async () => {
                const latestTx: any =
                    (await this.repo.findById(tx._id.toString())) || tx;
                const latestOrder: any =
                    (await this.repo.findOrderById(resolvedOrderId)) || order;

                if (
                    latestTx.status === "success" &&
                    latestOrder.paymentStatus === "success"
                ) {
                    return {
                        success: true,
                        confirmed: true,
                        alreadyPaid: true,
                        alreadyProcessed: true,
                        source: "database",
                        orderId: latestOrder._id,
                        transactionId: latestTx._id,
                        razorpayOrderId: latestTx.externalOrderId || null,
                        razorpayPaymentId:
                            latestTx.externalPaymentId ||
                            latestTx.razorpayPaymentId ||
                            null,
                        paymentStatus: "success",
                        orderStatus: latestOrder.status,
                        canRetry: false,
                        message: "Order payment already confirmed",
                    };
                }

                const provider: any = latestTx.providerConnection
                    ? await ProviderConnectionModel.findById(
                          latestTx.providerConnection
                      )
                    : await ProviderConnectionModel.findOne({
                          provider: "razorpay",
                          isActive: true,
                          isDeleted: false,
                      });

                if (!provider || provider.isDeleted || !provider.isActive) {
                    throw new Error("Payment provider not available");
                }

                const keyIdEncrypted = provider.credentials.get("keyId");
                const keySecretEncrypted = provider.credentials.get("keySecret");
                if (!keyIdEncrypted || !keySecretEncrypted) {
                    throw new Error("Razorpay credentials are missing");
                }

                const keyId = provider.decryptValue(keyIdEncrypted);
                const keySecret = provider.decryptValue(keySecretEncrypted);
                const razorpay = this.createRazorpayClient(keyId, keySecret);

                let paymentsResponse: any;
                try {
                    paymentsResponse = await this.withRazorpayTimeout(
                        razorpay.orders.fetchPayments(latestTx.externalOrderId),
                        8000,
                        "Razorpay order payments fetch"
                    );
                } catch (err: any) {
                    return {
                        success: false,
                        confirmed: false,
                        uncertain: true,
                        alreadyPaid: false,
                        orderId: latestOrder._id,
                        transactionId: latestTx._id,
                        razorpayOrderId: latestTx.externalOrderId,
                        razorpayPaymentId: latestTx.externalPaymentId || null,
                        paymentStatus: latestTx.status,
                        orderStatus: latestOrder.status,
                        canRetry: false,
                        message:
                            "Unable to reach Razorpay right now. Please check payment status shortly.",
                    };
                }

                const payments: any[] = Array.isArray(paymentsResponse?.items)
                    ? paymentsResponse.items
                    : [];

                const expectedAmountInPaise = Math.round(
                    Number(latestTx.amount || 0) * 100
                );
                const expectedCurrency = String(
                    latestTx.currency || "INR"
                ).toUpperCase();

                let capturedPayment = payments.find(
                    (p) => p?.status === "captured"
                );

                // Auto-capture if payment was left in "authorized" state
                if (!capturedPayment) {
                    const authorizedPayment = payments.find(
                        (p) => p?.status === "authorized"
                    );
                    if (authorizedPayment) {
                        const amountMatches =
                            Number(authorizedPayment.amount) ===
                            expectedAmountInPaise;
                        const currencyMatches =
                            String(
                                authorizedPayment.currency || ""
                            ).toUpperCase() === expectedCurrency;

                        if (amountMatches && currencyMatches) {
                            try {
                                const cap = await this.withRazorpayTimeout<any>(
                                    razorpay.payments.capture(
                                        authorizedPayment.id,
                                        expectedAmountInPaise,
                                        expectedCurrency
                                    ),
                                    8000,
                                    "Razorpay payment capture"
                                );
                                if (cap?.status === "captured") {
                                    capturedPayment = cap;
                                }
                            } catch {
                                try {
                                    const refetched =
                                        await this.withRazorpayTimeout<any>(
                                            razorpay.payments.fetch(
                                                authorizedPayment.id
                                            ),
                                            8000,
                                            "Razorpay payment re-fetch"
                                        );
                                    if (refetched?.status === "captured") {
                                        capturedPayment = refetched;
                                    }
                                } catch {
                                    // Keep authorized below
                                }
                            }

                            if (!capturedPayment) {
                                await this.repo.markAuthorized(
                                    latestTx._id.toString(),
                                    authorizedPayment.id,
                                    {
                                        razorpayOrderId:
                                            latestTx.externalOrderId,
                                        ...(authorizedPayment.method
                                            ? {
                                                  razorpayPaymentMethod: String(
                                                      authorizedPayment.method
                                                  ),
                                              }
                                            : {}),
                                    }
                                );
                                return {
                                    success: true,
                                    confirmed: false,
                                    alreadyPaid: false,
                                    source: "razorpay_api",
                                    orderId: latestOrder._id,
                                    transactionId: latestTx._id,
                                    razorpayOrderId: latestTx.externalOrderId,
                                    razorpayPaymentId: authorizedPayment.id,
                                    paymentStatus: "authorized",
                                    orderStatus: latestOrder.status,
                                    canRetry: false,
                                    message:
                                        "Payment is authorized on Razorpay and awaiting capture confirmation",
                                };
                            }
                        }
                    }
                }

                if (capturedPayment) {
                    const amountMatches =
                        Number(capturedPayment.amount) ===
                        expectedAmountInPaise;
                    const currencyMatches =
                        String(capturedPayment.currency || "").toUpperCase() ===
                        expectedCurrency;

                    if (!amountMatches || !currencyMatches) {
                        await this.repo.markFailed(latestTx._id.toString(), {
                            razorpayOrderId: latestTx.externalOrderId,
                            razorpayPaymentId: capturedPayment.id,
                            paymentFailureReason:
                                "Confirmed payment amount or currency mismatch",
                        });
                        throw new Error(
                            "Razorpay payment amount or currency mismatch"
                        );
                    }

                    const finalized = await this.finalizeOrderPayment(
                        latestTx,
                        capturedPayment.id,
                        {
                            razorpayPaymentId: capturedPayment.id,
                            razorpayOrderId: latestTx.externalOrderId,
                            razorpayPaymentStatus: "captured",
                            ...(capturedPayment.method
                                ? {
                                      razorpayPaymentMethod: String(
                                          capturedPayment.method
                                      ),
                                  }
                                : {}),
                            paymentCapturedAt: capturedPayment.created_at
                                ? new Date(
                                      Number(capturedPayment.created_at) * 1000
                                  )
                                : new Date(),
                        }
                    );

                    return {
                        success: true,
                        confirmed: true,
                        alreadyPaid: true,
                        alreadyProcessed: finalized.alreadyProcessed,
                        source: "razorpay_api",
                        orderId: latestOrder._id,
                        transactionId: latestTx._id,
                        razorpayOrderId: latestTx.externalOrderId,
                        razorpayPaymentId: capturedPayment.id,
                        paymentStatus: "success",
                        orderStatus: "placed",
                        canRetry: false,
                        message:
                            "Payment confirmed from Razorpay and order placed",
                    };
                }

                // Only mark failed if Razorpay explicitly recorded failed payment(s) and none captured/authorized
                if (
                    payments.length > 0 &&
                    payments.every((p) => p?.status === "failed")
                ) {
                    const lastFail = payments[payments.length - 1];
                    const failureReason =
                        lastFail?.error_reason ||
                        lastFail?.error_description ||
                        lastFail?.error_code ||
                        "Payment failed on Razorpay";

                    await this.repo.markFailed(latestTx._id.toString(), {
                        ...(lastFail?.id
                            ? { razorpayPaymentId: lastFail.id }
                            : {}),
                        razorpayOrderId: latestTx.externalOrderId,
                        razorpayPaymentStatus: "failed",
                        ...(lastFail?.error_code
                            ? { failureCode: String(lastFail.error_code) }
                            : {}),
                        ...(lastFail?.error_description
                            ? {
                                  failureDescription: String(
                                      lastFail.error_description
                                  ),
                              }
                            : {}),
                        paymentFailureReason: String(failureReason),
                    });

                    const hasSucceeded =
                        await this.repo.hasSuccessfulTransactionForOrder(
                            resolvedOrderId
                        );
                    if (!hasSucceeded) {
                        await this.repo.recordOrderPaymentFailure(
                            resolvedOrderId,
                            String(failureReason)
                        );
                    }

                    return {
                        success: true,
                        confirmed: false,
                        alreadyPaid: false,
                        source: "razorpay_api",
                        orderId: latestOrder._id,
                        transactionId: latestTx._id,
                        razorpayOrderId: latestTx.externalOrderId,
                        razorpayPaymentId: lastFail?.id || null,
                        paymentStatus: "failed",
                        orderStatus: latestOrder.status,
                        failureReason: String(failureReason),
                        canRetry: latestOrder.status !== "cancelled",
                        message: "Payment failed on Razorpay",
                    };
                }

                return null;
            });

            if (result) {
                return result;
            }
        }

        // No captured/authorized/failed payments found on Razorpay yet (e.g. user pressed back before paying)
        return {
            success: true,
            confirmed: false,
            alreadyPaid: false,
            source: "razorpay_api",
            orderId: order._id,
            transactionId: primaryTx._id,
            razorpayOrderId: primaryTx.externalOrderId || null,
            razorpayPaymentId: primaryTx.externalPaymentId || null,
            paymentStatus: primaryTx.status,
            orderStatus: order.status,
            canRetry:
                order.paymentStatus !== "success" && order.status !== "cancelled",
            message: "No completed payment found on Razorpay yet",
        };
    }

    private extractWebhookEntities(payload: any) {
        const eventType = String(payload?.event || "");
        const paymentEntity = payload?.payload?.payment?.entity || null;
        const orderEntity = payload?.payload?.order?.entity || null;
        const razorpayOrderId: string | undefined =
            paymentEntity?.order_id || orderEntity?.id || undefined;
        const paymentId: string | undefined = paymentEntity?.id || undefined;

        return {
            eventType,
            paymentEntity,
            orderEntity,
            razorpayOrderId,
            paymentId,
        };
    }

    private async handleCapturedOrPaidWebhook(
        transaction: any,
        eventType: string,
        eventId: string,
        paymentEntity: any,
        orderEntity: any
    ) {
        const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
        const paymentId = paymentEntity?.id || transaction.externalPaymentId || `RZP-ORD-${razorpayOrderId}`;

        if (razorpayOrderId !== transaction.externalOrderId) {
            throw new Error("Webhook Razorpay order ID mismatch");
        }

        const expectedAmountInPaise = Math.round(
            Number(transaction.amount || 0) * 100
        );
        const receivedAmountInPaise = Number(
            paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount ?? 0
        );

        if (expectedAmountInPaise <= 0 || receivedAmountInPaise !== expectedAmountInPaise) {
            throw new Error("Webhook payment amount mismatch");
        }

        const expectedCurrency = String(
            transaction.currency || "INR"
        ).toUpperCase();
        const receivedCurrency = String(
            paymentEntity?.currency ?? orderEntity?.currency ?? ""
        ).toUpperCase();

        if (receivedCurrency !== expectedCurrency) {
            throw new Error("Webhook payment currency mismatch");
        }

        const isCaptured =
            eventType === "order.paid"
                ? paymentEntity?.status === "captured" || orderEntity?.status === "paid"
                : paymentEntity?.status === "captured";

        if (!isCaptured) {
            return {
                success: true,
                ignored: true,
                message: `Payment status is ${paymentEntity?.status || orderEntity?.status || "unknown"}`,
            };
        }

        const captureMeta: PaymentCaptureMetadata = {
            razorpayPaymentId: paymentId,
            razorpayOrderId,
            razorpayPaymentStatus: "captured",
            ...(paymentEntity?.method
                ? { razorpayPaymentMethod: String(paymentEntity.method) }
                : {}),
            paymentCapturedAt: paymentEntity?.created_at
                ? new Date(Number(paymentEntity.created_at) * 1000)
                : new Date(),
            webhookEventId: eventId,
        };

        console.info(
            JSON.stringify({
                event: "razorpay.webhook.payment_captured",
                eventId,
                eventType,
                transactionId: transaction._id.toString(),
                razorpayOrderId,
                paymentId,
            })
        );

        if (transaction.metadata?.type === "manual_delivery") {
            const { manualDeliveryId } = transaction.metadata || {};
            await this.repo.markSuccess(
                transaction._id.toString(),
                paymentId,
                captureMeta
            );
            const updatedDelivery: any = await this.repo.markManualDeliveryPaid(
                manualDeliveryId,
                transaction._id.toString(),
                transaction.paymentMethod
            );
            const delivery = await this.repo.findManualDeliveryById(manualDeliveryId);
            void this.manualDeliveryNotificationService.notifyDriversNewAvailableDelivery(
                updatedDelivery || delivery
            );
            return {
                success: true,
                message: "Manual delivery payment verified via webhook",
                deliveryId: manualDeliveryId,
            };
        }

        return await this.finalizeOrderPayment(transaction, paymentId, captureMeta);
    }

    private async handleAuthorizedWebhook(
        transaction: any,
        eventId: string,
        paymentEntity: any,
        razorpayOrderId: string
    ) {
        if (transaction.status === "success") {
            return {
                success: true,
                alreadyProcessed: true,
                message: "Payment already captured; authorization event ignored",
            };
        }

        await this.repo.markAuthorized(
            transaction._id.toString(),
            paymentEntity?.id,
            {
                razorpayOrderId,
                ...(paymentEntity?.method
                    ? { razorpayPaymentMethod: String(paymentEntity.method) }
                    : {}),
                webhookEventId: eventId,
            }
        );

        return {
            success: true,
            message: "Razorpay payment authorization recorded",
            status: "authorized",
        };
    }

    private async handleFailedWebhook(
        transaction: any,
        eventId: string,
        paymentEntity: any,
        razorpayOrderId: string
    ) {
        if (transaction.status === "success") {
            return {
                success: true,
                alreadyProcessed: true,
                message: "Payment already captured; failure event ignored",
            };
        }

        const failureCode = paymentEntity?.error_code
            ? String(paymentEntity.error_code)
            : undefined;
        const failureDescription = paymentEntity?.error_description
            ? String(paymentEntity.error_description)
            : undefined;
        const failureReason =
            paymentEntity?.error_reason ||
            failureDescription ||
            failureCode ||
            "Payment failed on Razorpay";

        await this.repo.markFailed(transaction._id.toString(), {
            ...(paymentEntity?.id ? { razorpayPaymentId: paymentEntity.id } : {}),
            razorpayOrderId,
            razorpayPaymentStatus: "failed",
            ...(paymentEntity?.method
                ? { razorpayPaymentMethod: String(paymentEntity.method) }
                : {}),
            ...(failureCode ? { failureCode } : {}),
            ...(failureDescription ? { failureDescription } : {}),
            paymentFailureReason: String(failureReason),
            webhookEventId: eventId,
        });

        const orderId = transaction.metadata?.orderId?.toString();
        if (orderId) {
            const hasSucceeded = await this.repo.hasSuccessfulTransactionForOrder(orderId);
            if (!hasSucceeded) {
                await this.repo.recordOrderPaymentFailure(
                    orderId,
                    String(failureReason),
                    eventId
                );
            }
        }

        console.info(
            JSON.stringify({
                event: "razorpay.webhook.payment_failed",
                eventId,
                transactionId: transaction._id.toString(),
                razorpayOrderId,
                paymentId: paymentEntity?.id || null,
                failureCode: failureCode || null,
            })
        );

        return {
            success: true,
            message: "Failed Razorpay payment recorded",
        };
    }

    async handleRazorpayWebhook(
        payload: any,
        rawBody: Buffer,
        signature: string,
        eventIdHeader?: string | null
    ) {
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

        if (!webhookSecret) {
            throw new Error("RAZORPAY_WEBHOOK_SECRET is not configured");
        }

        if (!rawBody || !Buffer.isBuffer(rawBody) || !signature) {
            throw new Error("Invalid Razorpay webhook request");
        }

        const {
            eventType,
            paymentEntity,
            orderEntity,
            razorpayOrderId,
            paymentId,
        } = this.extractWebhookEntities(payload);

        const resolvedEventId =
            (eventIdHeader && eventIdHeader.trim()) ||
            (payload?.id && String(payload.id).trim()) ||
            `rzp_${eventType || "unknown"}_${razorpayOrderId || "no_order"}_${paymentId || "no_pay"}_${payload?.created_at || "0"}`;

        console.info(
            JSON.stringify({
                event: "razorpay.webhook.received",
                eventId: resolvedEventId,
                eventType,
                razorpayOrderId: razorpayOrderId || null,
                paymentId: paymentId || null,
            })
        );

        const expectedSignature = crypto
            .createHmac("sha256", webhookSecret)
            .update(rawBody)
            .digest("hex");

        const expectedBuffer = Buffer.from(expectedSignature, "utf8");
        const receivedBuffer = Buffer.from(String(signature), "utf8");

        const signatureValid =
            expectedBuffer.length === receivedBuffer.length &&
            crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

        if (!signatureValid) {
            console.warn(
                JSON.stringify({
                    event: "razorpay.webhook.signature_failed",
                    eventId: resolvedEventId,
                    eventType,
                })
            );
            throw new Error("Invalid Razorpay webhook signature");
        }

        console.info(
            JSON.stringify({
                event: "razorpay.webhook.signature_verified",
                eventId: resolvedEventId,
                eventType,
            })
        );

        return await this.withLock(`webhook:${resolvedEventId}`, async () => {
            const claim = await this.repo.claimWebhookEvent({
                eventId: resolvedEventId,
                eventType: eventType || "unknown",
                ...(paymentId ? { paymentId } : {}),
                ...(razorpayOrderId ? { razorpayOrderId } : {}),
                payload,
            });

            if (claim.alreadyProcessed) {
                console.info(
                    JSON.stringify({
                        event: "razorpay.webhook.duplicate_ignored",
                        eventId: resolvedEventId,
                        eventType,
                    })
                );
                return {
                    success: true,
                    duplicate: true,
                    eventId: resolvedEventId,
                    message: `Webhook event ${resolvedEventId} already processed`,
                };
            }

            if (claim.inProgress && !claim.claimed) {
                return {
                    success: true,
                    duplicate: true,
                    inProgress: true,
                    eventId: resolvedEventId,
                    message: `Webhook event ${resolvedEventId} is currently processing`,
                };
            }

            try {
                if (!SUPPORTED_WEBHOOK_EVENTS.has(eventType)) {
                    await this.repo.finalizeWebhookEvent(resolvedEventId, "ignored");
                    return {
                        success: true,
                        ignored: true,
                        message: `Webhook event ${eventType || "unknown"} ignored`,
                    };
                }

                if (!razorpayOrderId) {
                    await this.repo.finalizeWebhookEvent(resolvedEventId, "ignored");
                    return {
                        success: true,
                        ignored: true,
                        message: `Webhook event ${eventType} missing Razorpay order_id`,
                    };
                }

                const transaction: any = await this.repo.findByExternalOrderId(
                    razorpayOrderId
                );

                if (!transaction) {
                    console.warn(
                        JSON.stringify({
                            event: "razorpay.webhook.unknown_order",
                            eventId: resolvedEventId,
                            razorpayOrderId,
                        })
                    );
                    await this.repo.finalizeWebhookEvent(resolvedEventId, "ignored");
                    return {
                        success: true,
                        ignored: true,
                        message: "No local transaction found for Razorpay order",
                    };
                }

                const isOrderFlow = Boolean((transaction.metadata as any)?.orderId);
                const isManualDeliveryFlow =
                    (transaction.metadata as any)?.type === "manual_delivery" &&
                    Boolean((transaction.metadata as any)?.manualDeliveryId);

                if (!isOrderFlow && !isManualDeliveryFlow) {
                    await this.repo.finalizeWebhookEvent(resolvedEventId, "ignored", {
                        transactionId: transaction._id.toString(),
                    });
                    return {
                        success: true,
                        ignored: true,
                        message: "Webhook transaction is not a supported order flow",
                    };
                }

                const result = await this.withLock(
                    `tx:${transaction._id.toString()}`,
                    async () => {
                        const latestTx: any =
                            (await this.repo.findById(transaction._id.toString())) ||
                            transaction;

                        if (eventType === "payment.failed") {
                            return await this.handleFailedWebhook(
                                latestTx,
                                resolvedEventId,
                                paymentEntity,
                                razorpayOrderId
                            );
                        }

                        if (eventType === "payment.authorized") {
                            return await this.handleAuthorizedWebhook(
                                latestTx,
                                resolvedEventId,
                                paymentEntity,
                                razorpayOrderId
                            );
                        }

                        if (eventType === "payment.pending") {
                            await this.repo.markPendingSync(latestTx._id.toString(), {
                                ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
                                razorpayOrderId,
                                razorpayPaymentStatus: paymentEntity?.status || "pending",
                                ...(paymentEntity?.method
                                    ? { razorpayPaymentMethod: String(paymentEntity.method) }
                                    : {}),
                                webhookEventId: resolvedEventId,
                            });
                            return {
                                success: true,
                                message: "Razorpay pending payment state synchronized",
                            };
                        }

                        if (eventType === "payment.updated") {
                            const updatedStatus = String(paymentEntity?.status || "");
                            if (updatedStatus === "captured") {
                                return await this.handleCapturedOrPaidWebhook(
                                    latestTx,
                                    eventType,
                                    resolvedEventId,
                                    paymentEntity,
                                    orderEntity
                                );
                            }
                            if (updatedStatus === "authorized") {
                                return await this.handleAuthorizedWebhook(
                                    latestTx,
                                    resolvedEventId,
                                    paymentEntity,
                                    razorpayOrderId
                                );
                            }
                            if (updatedStatus === "failed") {
                                return await this.handleFailedWebhook(
                                    latestTx,
                                    resolvedEventId,
                                    paymentEntity,
                                    razorpayOrderId
                                );
                            }
                            await this.repo.markPendingSync(latestTx._id.toString(), {
                                ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
                                razorpayOrderId,
                                ...(updatedStatus ? { razorpayPaymentStatus: updatedStatus } : {}),
                                webhookEventId: resolvedEventId,
                            });
                            return {
                                success: true,
                                message: `Razorpay payment update (${updatedStatus || "unknown"}) synchronized`,
                            };
                        }

                        // payment.captured or order.paid
                        return await this.handleCapturedOrPaidWebhook(
                            latestTx,
                            eventType,
                            resolvedEventId,
                            paymentEntity,
                            orderEntity
                        );
                    }
                );

                await this.repo.finalizeWebhookEvent(
                    resolvedEventId,
                    (result as any)?.ignored ? "ignored" : "processed",
                    {
                        transactionId: transaction._id.toString(),
                        ...(transaction.metadata?.orderId
                            ? { internalOrderId: transaction.metadata.orderId.toString() }
                            : {}),
                        ...(paymentId ? { paymentId } : {}),
                        razorpayOrderId,
                    }
                );

                return result;
            } catch (error: any) {
                console.error(
                    JSON.stringify({
                        event: "razorpay.webhook.error",
                        eventId: resolvedEventId,
                        eventType,
                        razorpayOrderId: razorpayOrderId || null,
                        error: error?.message || "Unknown webhook error",
                    })
                );
                await this.repo.finalizeWebhookEvent(resolvedEventId, "failed", {
                    ...(paymentId ? { paymentId } : {}),
                    ...(razorpayOrderId ? { razorpayOrderId } : {}),
                    errorMessage: error?.message || "Webhook processing failed",
                });
                throw error;
            }
        });
    }

    async getAll() {
        return await this.repo.findAll();
    }

    async getById(id: string) {
        const item = await this.repo.findById(id);

        if (!item) {
            throw new Error("Transaction not found");
        }

        return item;
    }

    async markSuccess(id: string, externalPaymentId?: string) {
        return await this.repo.markSuccess(id, externalPaymentId);
    }

    async markFailed(id: string) {
        return await this.repo.markFailed(id);
    }

    async cancel(id: string) {
        return await this.repo.cancel(id);
    }

    private async sendOrderPaidNotificationToDrivers(parentOrderId: any) {
        try {
            if (!parentOrderId) {
                console.log("Driver push skipped: parentOrderId missing");
                return;
            }

            const vendorOrders: any[] = await OrderVendorModel.find({
                parentOrder: parentOrderId,
                isActive: true,
            })
                .select(
                    "_id orderNumber vendorOrderNumber totalAmount paymentStatus"
                )
                .lean();

            if (!vendorOrders.length) {
                console.log(
                    "Driver push skipped: no vendor orders found"
                );
                return;
            }

            const paidVendorOrders = vendorOrders.filter(
                (item: any) => item?.paymentStatus === "success"
            );

            const ordersForNotification = paidVendorOrders.length
                ? paidVendorOrders
                : vendorOrders;

            const firstVendorOrder = ordersForNotification[0];

            const orderNumber =
                firstVendorOrder?.orderNumber?.toString?.() || "";

            const title = "New delivery order available";

            const body = orderNumber
                ? `Paid order ${orderNumber} is ready for a driver. Open available orders to take it.`
                : "A new paid delivery order is available. Open available orders to take it.";

            const result =
                await this.firebaseTokenService.sendDataNotificationToRole({
                    role: "driver",
                    title,
                    body,
                    data: {
                        type: "DRIVER_NEW_PAID_ORDER",
                        screen: "DRIVER_AVAILABLE_ORDERS",
                        parentOrderId: parentOrderId.toString(),
                        orderNumber,
                        vendorOrderCount:
                            ordersForNotification.length.toString(),
                        sound: NOTIFICATION_SOUNDS.ORDER_ALERT,
                        channelId: NOTIFICATION_CHANNELS.ORDER_ALERT,
                    },
                });

            console.log(
                "Driver paid-order push completed:",
                result
            );
        } catch (error: any) {
            console.log(
                "Driver paid-order push error:",
                error?.message || error
            );
        }
    }

    private async sendOrderPaidNotificationToVendors(parentOrderId: any) {
        try {
            if (!parentOrderId) {
                console.log("Vendor push skipped: parentOrderId missing");
                return;
            }

            const vendorOrders: any[] = await OrderVendorModel.find({
                parentOrder: parentOrderId,
                isActive: true,
            })
                .select("_id vendor orderNumber vendorOrderNumber totalAmount status paymentStatus")
                .lean();

            if (!vendorOrders || vendorOrders.length === 0) {
                console.log("Vendor push skipped: no vendor orders found");
                return;
            }

            const payableVendorOrders = vendorOrders.filter((vendorOrder: any) =>
                vendorOrder?.vendor &&
                vendorOrder?.paymentStatus === "success" &&
                vendorOrder?.status === "placed"
            );

            if (payableVendorOrders.length === 0) {
                console.log("Vendor push skipped: no placed paid vendor orders found");
                return;
            }

            const failedVendorIds: string[] = [];

            for (const vendorOrder of payableVendorOrders) {
                const vendorId = vendorOrder.vendor?.toString?.();
                const vendorOrderId = vendorOrder._id?.toString?.() || "";
                const orderNumber = vendorOrder.orderNumber?.toString?.() || "";
                const vendorOrderNumber = vendorOrder.vendorOrderNumber?.toString?.() || "";
                const displayOrderNumber = vendorOrderNumber || orderNumber;

                if (!vendorId) {
                    continue;
                }

                try {
                    const title = "New order received";
                    const body = displayOrderNumber
                        ? `New order ${displayOrderNumber} received. Payment successful.`
                        : "A new order has been placed and payment was successful.";

                    await this.firebaseTokenService.sendNotificationToUser({
                        userId: vendorId,
                        title,
                        body,
                        data: {
                            type: "NEW_VENDOR_ORDER",
                            event: "PAYMENT_SUCCESS",
                            eventType: "PAYMENT_SUCCESS",
                            screen: "VENDOR_ORDER_DETAILS",
                            orderId: parentOrderId.toString(),
                            parentOrderId: parentOrderId.toString(),
                            vendorOrderId,
                            orderNumber,
                            vendorOrderNumber,
                            status: "placed",
                            paymentStatus: "success",
                            sound: NOTIFICATION_SOUNDS.ORDER_ALERT,
                            channelId: NOTIFICATION_CHANNELS.ORDER_ALERT,
                            click_action: NOTIFICATION_CLICK_ACTIONS.FLUTTER,
                        },
                    });
                } catch (error: any) {
                    failedVendorIds.push(vendorId);

                    console.log(
                        "Vendor push failed for vendor:",
                        vendorId,
                        error.message
                    );
                }
            }

            console.log("Vendor order payment push completed", {
                totalVendorOrders: payableVendorOrders.length,
                failedVendors: failedVendorIds.length,
            });
        } catch (error: any) {
            console.log("Vendor order payment push error:", error.message);
        }
    }
}
