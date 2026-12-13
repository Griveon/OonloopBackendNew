import mongoose from "mongoose";
import { PaymentTransactionModel } from "../models/paymenttransaction.model.js";
import { RazorpayWebhookEventModel } from "../models/razorpay-webhook-event.model.js";
import type { IPaymentTransaction } from "../interfaces/paymenttransaction.interface.js";
import type { WebhookProcessingStatus } from "../interfaces/razorpay-webhook-event.interface.js";
import { OrderModel } from "../../order/models/order.model.js";
import { OrderVendorModel } from "../../vendororder/models/vendororder.model.js";
import { PersonalShopperBookingModel } from "../../personalshopper/models/personalshopper.model.js";
import { PreorderOrderModel } from "../../preorder/models/preorderorder.model.js";
import { BuyForMeRequestModel } from "../../buyforme/models/buyforme.model.js";
import { ManualDeliveryModel } from "../../manualdelivery/models/manualdelivery.model.js";

export interface PaymentCaptureMetadata {
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    razorpayPaymentStatus?: string;
    razorpayPaymentMethod?: string;
    paymentCapturedAt?: Date;
    webhookEventId?: string;
}

export interface PaymentFailureMetadata {
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    razorpayPaymentStatus?: string;
    razorpayPaymentMethod?: string;
    failureCode?: string;
    failureDescription?: string;
    paymentFailureReason?: string;
    webhookEventId?: string;
}

export class PaymentTransactionRepository {
    async create(data: Partial<IPaymentTransaction>) {
        return await PaymentTransactionModel.create(data);
    }

    async findAll() {
        return await PaymentTransactionModel.find({ isActive: true })
            .sort({ createdAt: -1 });
    }

    async findById(id: string) {
        return await PaymentTransactionModel.findOne({
            _id: id,
            isActive: true,
        });
    }

    async findByExternalOrderId(externalOrderId: string) {
        return await PaymentTransactionModel.findOne({
            $or: [
                { externalOrderId },
                { razorpayOrderId: externalOrderId },
            ],
            isActive: true,
        }).sort({ createdAt: -1 });
    }

    async findByExternalPaymentId(externalPaymentId: string) {
        return await PaymentTransactionModel.findOne({
            $or: [
                { externalPaymentId },
                { razorpayPaymentId: externalPaymentId },
            ],
            isActive: true,
        });
    }

    async findByOrderId(orderId: string) {
        return await PaymentTransactionModel.find({
            "metadata.orderId": orderId,
            isActive: true,
        }).sort({ createdAt: -1 });
    }

    async findLatestByOrderId(orderId: string) {
        return await PaymentTransactionModel.findOne({
            "metadata.orderId": orderId,
            isActive: true,
        }).sort({ createdAt: -1 });
    }

    async hasSuccessfulTransactionForOrder(orderId: string): Promise<boolean> {
        const count = await PaymentTransactionModel.countDocuments({
            "metadata.orderId": orderId,
            status: "success",
            isActive: true,
        });
        return count > 0;
    }

    async findOrderById(id: string) {
        return await OrderModel.findOne({
            _id: id,
            isActive: true,
        });
    }

    async update(id: string, data: Partial<IPaymentTransaction>) {
        return await PaymentTransactionModel.findByIdAndUpdate(
            id,
            data,
            { new: true }
        );
    }

    async markSuccess(
        id: string,
        externalPaymentId?: string,
        captureMeta?: PaymentCaptureMetadata,
        session?: mongoose.ClientSession
    ) {
        const now = captureMeta?.paymentCapturedAt || new Date();
        const update: any = {
            status: "success",
            paidAt: now,
            paymentCapturedAt: now,
            razorpayPaymentStatus: captureMeta?.razorpayPaymentStatus || "captured",
        };

        const paymentId = captureMeta?.razorpayPaymentId || externalPaymentId;
        if (paymentId) {
            update.externalPaymentId = paymentId;
            update.razorpayPaymentId = paymentId;
        }
        if (captureMeta?.razorpayOrderId) {
            update.razorpayOrderId = captureMeta.razorpayOrderId;
        }
        if (captureMeta?.razorpayPaymentMethod) {
            update.razorpayPaymentMethod = captureMeta.razorpayPaymentMethod;
        }
        if (captureMeta?.webhookEventId) {
            update.webhookEventId = captureMeta.webhookEventId;
        }

        const updated = await PaymentTransactionModel.findOneAndUpdate(
            {
                _id: id,
                isActive: true,
                status: { $ne: "success" },
            },
            {
                $set: update,
                $unset: {
                    failedAt: 1,
                    paymentFailureReason: 1,
                    failureCode: 1,
                    failureDescription: 1,
                },
            },
            { new: true, ...(session ? { session } : {}) }
        );

        // Keep the old method contract: return the transaction even when it was
        // already successful and no update was required.
        return updated || await this.findById(id);
    }

    async markAuthorized(
        id: string,
        externalPaymentId?: string,
        meta?: {
            razorpayOrderId?: string;
            razorpayPaymentMethod?: string;
            webhookEventId?: string;
        }
    ) {
        const update: any = {
            status: "authorized",
            razorpayPaymentStatus: "authorized",
            paymentAuthorizedAt: new Date(),
        };

        if (externalPaymentId) {
            update.externalPaymentId = externalPaymentId;
            update.razorpayPaymentId = externalPaymentId;
        }
        if (meta?.razorpayOrderId) {
            update.razorpayOrderId = meta.razorpayOrderId;
        }
        if (meta?.razorpayPaymentMethod) {
            update.razorpayPaymentMethod = meta.razorpayPaymentMethod;
        }
        if (meta?.webhookEventId) {
            update.webhookEventId = meta.webhookEventId;
        }

        const updated = await PaymentTransactionModel.findOneAndUpdate(
            {
                _id: id,
                isActive: true,
                status: { $nin: ["success", "failed"] },
            },
            { $set: update },
            { new: true }
        );

        return updated || await this.findById(id);
    }

    async markPendingSync(
        id: string,
        meta?: {
            razorpayPaymentId?: string;
            razorpayOrderId?: string;
            razorpayPaymentStatus?: string;
            razorpayPaymentMethod?: string;
            webhookEventId?: string;
        }
    ) {
        const update: any = {};
        if (meta?.razorpayPaymentId) {
            update.externalPaymentId = meta.razorpayPaymentId;
            update.razorpayPaymentId = meta.razorpayPaymentId;
        }
        if (meta?.razorpayOrderId) update.razorpayOrderId = meta.razorpayOrderId;
        if (meta?.razorpayPaymentStatus) update.razorpayPaymentStatus = meta.razorpayPaymentStatus;
        if (meta?.razorpayPaymentMethod) update.razorpayPaymentMethod = meta.razorpayPaymentMethod;
        if (meta?.webhookEventId) update.webhookEventId = meta.webhookEventId;

        if (Object.keys(update).length === 0) {
            return await this.findById(id);
        }

        const updated = await PaymentTransactionModel.findOneAndUpdate(
            {
                _id: id,
                isActive: true,
                status: { $nin: ["success", "authorized", "failed"] },
            },
            { $set: update },
            { new: true }
        );

        return updated || await this.findById(id);
    }

    async markFailed(id: string, failureMeta?: PaymentFailureMetadata) {
        const update: any = {
            status: "failed",
            failedAt: new Date(),
            razorpayPaymentStatus: failureMeta?.razorpayPaymentStatus || "failed",
        };

        if (failureMeta?.razorpayPaymentId) {
            update.externalPaymentId = failureMeta.razorpayPaymentId;
            update.razorpayPaymentId = failureMeta.razorpayPaymentId;
        }
        if (failureMeta?.razorpayOrderId) {
            update.razorpayOrderId = failureMeta.razorpayOrderId;
        }
        if (failureMeta?.razorpayPaymentMethod) {
            update.razorpayPaymentMethod = failureMeta.razorpayPaymentMethod;
        }
        if (failureMeta?.failureCode) {
            update.failureCode = failureMeta.failureCode;
        }
        if (failureMeta?.failureDescription) {
            update.failureDescription = failureMeta.failureDescription;
        }
        if (failureMeta?.paymentFailureReason) {
            update.paymentFailureReason = failureMeta.paymentFailureReason;
        }
        if (failureMeta?.webhookEventId) {
            update.webhookEventId = failureMeta.webhookEventId;
        }

        const updated = await PaymentTransactionModel.findOneAndUpdate(
            {
                _id: id,
                isActive: true,
                status: { $ne: "success" },
            },
            { $set: update },
            { new: true }
        );

        return updated || await this.findById(id);
    }

    async cancel(id: string) {
        const updated = await PaymentTransactionModel.findOneAndUpdate(
            {
                _id: id,
                isActive: true,
                status: { $ne: "success" },
            },
            { $set: { status: "cancelled" } },
            { new: true }
        );

        return updated || await this.findById(id);
    }

    async markOrderPaid(
        orderId: string,
        transactionId: string,
        captureMeta?: PaymentCaptureMetadata,
        session?: mongoose.ClientSession
    ) {
        const paidAt = captureMeta?.paymentCapturedAt || new Date();

        const orderSet: any = {
            paymentTransaction: transactionId,
            paymentStatus: "success",
            status: "placed",
            paymentCapturedAt: paidAt,
            updatedAt: paidAt,
        };
        if (captureMeta?.razorpayPaymentId) {
            orderSet.razorpayPaymentId = captureMeta.razorpayPaymentId;
        }
        if (captureMeta?.razorpayOrderId) {
            orderSet.razorpayOrderId = captureMeta.razorpayOrderId;
        }
        if (captureMeta?.razorpayPaymentMethod) {
            orderSet.razorpayPaymentMethod = captureMeta.razorpayPaymentMethod;
        }
        if (captureMeta?.webhookEventId) {
            orderSet.webhookEventId = captureMeta.webhookEventId;
        }

        // Update the parent order only once. This prevents duplicate tracking
        // entries when mobile verification and Razorpay webhook arrive together.
        const updatedOrder = await OrderModel.findOneAndUpdate(
            {
                _id: orderId,
                isActive: true,
                paymentStatus: { $ne: "success" },
            },
            {
                $set: orderSet,
                $unset: { paymentFailureReason: 1 },
                $push: {
                    trackingHistory: {
                        title: "Payment successful",
                        status: "placed",
                        remark: "Payment successful and order placed",
                        updatedByRole: "system",
                        updatedAt: paidAt,
                    },
                },
            },
            { new: true, ...(session ? { session } : {}) }
        );

        // Same idempotent protection for vendor orders.
        await OrderVendorModel.updateMany(
            {
                parentOrder: orderId,
                isActive: true,
                paymentStatus: { $ne: "success" },
            },
            {
                $set: {
                    paymentTransaction: transactionId,
                    paymentStatus: "success",
                    status: "placed",
                    updatedAt: paidAt,
                },
                $push: {
                    trackingHistory: {
                        title: "Payment successful",
                        status: "placed",
                        remark: "Payment successful and vendor order placed",
                        updatedByRole: "system",
                        updatedAt: paidAt,
                    },
                },
            },
            session ? { session } : undefined
        );

        return {
            order: updatedOrder || await this.findOrderById(orderId),
            paymentStatusChanged: Boolean(updatedOrder),
        };
    }

    async recordOrderPaymentFailure(orderId: string, reason: string, webhookEventId?: string) {
        const update: any = {
            paymentFailureReason: reason,
        };
        if (webhookEventId) {
            update.webhookEventId = webhookEventId;
        }
        return await OrderModel.findOneAndUpdate(
            {
                _id: orderId,
                isActive: true,
                paymentStatus: { $ne: "success" },
            },
            { $set: update },
            { new: true }
        );
    }

    // ----- Razorpay Webhook Event Idempotency -----
    async claimWebhookEvent(params: {
        eventId: string;
        eventType: string;
        paymentId?: string;
        razorpayOrderId?: string;
        payload?: Record<string, any>;
    }): Promise<{
        claimed: boolean;
        alreadyProcessed: boolean;
        inProgress: boolean;
        eventDoc: any;
    }> {
        try {
            const created = await RazorpayWebhookEventModel.create({
                eventId: params.eventId,
                eventType: params.eventType,
                ...(params.paymentId ? { paymentId: params.paymentId } : {}),
                ...(params.razorpayOrderId ? { razorpayOrderId: params.razorpayOrderId } : {}),
                ...(params.payload ? { payload: params.payload } : {}),
                processingStatus: "processing",
                attempts: 1,
            });
            return {
                claimed: true,
                alreadyProcessed: false,
                inProgress: false,
                eventDoc: created,
            };
        } catch (err: any) {
            if (err?.code !== 11000) {
                throw err;
            }
        }

        const existing = await RazorpayWebhookEventModel.findOne({
            eventId: params.eventId,
        });

        if (!existing) {
            return {
                claimed: false,
                alreadyProcessed: false,
                inProgress: true,
                eventDoc: null,
            };
        }

        if (
            existing.processingStatus === "processed" ||
            existing.processingStatus === "ignored"
        ) {
            return {
                claimed: false,
                alreadyProcessed: true,
                inProgress: false,
                eventDoc: existing,
            };
        }

        if (existing.processingStatus === "failed") {
            const retried = await RazorpayWebhookEventModel.findOneAndUpdate(
                {
                    eventId: params.eventId,
                    processingStatus: "failed",
                },
                {
                    $set: {
                        processingStatus: "processing",
                        ...(params.payload ? { payload: params.payload } : {}),
                    },
                    $inc: { attempts: 1 },
                    $unset: { errorMessage: 1 },
                },
                { new: true }
            );
            if (retried) {
                return {
                    claimed: true,
                    alreadyProcessed: false,
                    inProgress: false,
                    eventDoc: retried,
                };
            }
        }

        return {
            claimed: false,
            alreadyProcessed: false,
            inProgress: true,
            eventDoc: existing,
        };
    }

    async finalizeWebhookEvent(
        eventId: string,
        status: Extract<WebhookProcessingStatus, "processed" | "ignored" | "failed">,
        details?: {
            transactionId?: string;
            internalOrderId?: string;
            paymentId?: string;
            razorpayOrderId?: string;
            errorMessage?: string;
        }
    ) {
        const setFields: any = {
            processingStatus: status,
        };
        if (status === "processed" || status === "ignored") {
            setFields.processedAt = new Date();
        }
        if (details?.transactionId) setFields.transactionId = details.transactionId;
        if (details?.internalOrderId) setFields.internalOrderId = details.internalOrderId;
        if (details?.paymentId) setFields.paymentId = details.paymentId;
        if (details?.razorpayOrderId) setFields.razorpayOrderId = details.razorpayOrderId;
        if (details?.errorMessage) setFields.errorMessage = details.errorMessage;

        return await RazorpayWebhookEventModel.findOneAndUpdate(
            { eventId },
            { $set: setFields },
            { new: true }
        );
    }

    async markOrderFailed(orderId: string) {
        const failedAt = new Date();

        // Never downgrade an already-paid order because a late/duplicate failed
        // event can arrive after another successful payment attempt.
        const updatedOrder = await OrderModel.findOneAndUpdate(
            {
                _id: orderId,
                isActive: true,
                paymentStatus: { $ne: "success" },
            },
            {
                $set: {
                    status: "cancelled",
                    paymentStatus: "failed",
                    updatedAt: failedAt,
                },
                $push: {
                    trackingHistory: {
                        title: "Payment failed",
                        status: "cancelled",
                        remark: "Payment failed and order cancelled",
                        updatedByRole: "system",
                        updatedAt: failedAt,
                    },
                },
            },
            { new: true }
        );

        await OrderVendorModel.updateMany(
            {
                parentOrder: orderId,
                isActive: true,
                paymentStatus: { $ne: "success" },
            },
            {
                $set: {
                    status: "cancelled",
                    paymentStatus: "failed",
                    updatedAt: failedAt,
                },
                $push: {
                    trackingHistory: {
                        title: "Payment failed",
                        status: "cancelled",
                        remark: "Payment failed and vendor order cancelled",
                        updatedByRole: "system",
                        updatedAt: failedAt,
                    },
                },
            }
        );

        return updatedOrder || await this.findOrderById(orderId);
    }

    // ----- Personal Shopper booking -----
    async findBookingById(id: string) {
        return await PersonalShopperBookingModel.findOne({
            _id: id,
            isActive: true,
        });
    }

    async markBookingPaid(bookingId: string, transactionId: string) {
        return await PersonalShopperBookingModel.findByIdAndUpdate(
            bookingId,
            {
                paymentTransaction: transactionId,
                paymentStatus: "paid",
                status: "confirmed",
            },
            { new: true }
        );
    }

    // ----- Preorder -----
    async findPreorderById(id: string) {
        return await PreorderOrderModel.findOne({
            _id: id,
            isActive: true,
        });
    }

    async markPreorderPaid(preorderId: string, transactionId: string) {
        const paidAt = new Date();

        return await PreorderOrderModel.findByIdAndUpdate(
            preorderId,
            {
                $set: {
                    paymentTransaction: transactionId,
                    paymentStatus: "success",
                    status: "placed",
                    placedAt: paidAt,
                },
                $push: {
                    trackingHistory: {
                        title: "Payment successful",
                        status: "placed",
                        remark: "Payment successful and preorder placed",
                        updatedByRole: "system",
                        updatedAt: paidAt,
                    },
                },
            },
            { new: true }
        );
    }

    async findBuyForMeById(id: string) {
        return await BuyForMeRequestModel.findOne({
            _id: id,
            isActive: true,
        });
    }

    async markBuyForMePaid(requestId: string, transactionId: string) {
        return await BuyForMeRequestModel.findByIdAndUpdate(
            requestId,
            {
                paymentTransaction: transactionId,
                paymentStatus: "paid",
                status: "confirmed",
            },
            { new: true }
        );
    }

    // ----- Manual Delivery -----
    async findManualDeliveryById(id: string) {
        return await ManualDeliveryModel.findOne({
            _id: id,
            isActive: true,
        });
    }

    async markManualDeliveryPaid(
        deliveryId: string,
        transactionId: string,
        paymentMethodId?: string
    ) {
        const update: Record<string, any> = {
            paymentTransaction: transactionId,
            paymentStatus: "paid",
            paidAt: new Date(),
        };

        if (paymentMethodId) {
            update.paymentMethod = paymentMethodId;
        }

        return await ManualDeliveryModel.findByIdAndUpdate(
            deliveryId,
            { $set: update },
            { new: true }
        )
            .populate("vendor", "firstName lastName mobileNumber email")
            .populate("vendorProfile", "storeName storeLocationAddress storeLogo")
            .populate("driver", "vehicleType vehicleNumber profileStatus isOnline")
            .populate("driverUser", "firstName lastName mobileNumber")
            .populate("createdBy", "firstName lastName email role");
    }
}
