import mongoose, { Schema, Model } from "mongoose";
import type { IPaymentTransactionDocument } from "../interfaces/paymenttransaction.interface.js";

const PaymentTransactionSchema: Schema<IPaymentTransactionDocument> =
    new Schema(
        {
            paymentMethod: {
                type: Schema.Types.ObjectId,
                ref: "PaymentMethod",
                required: true,
            },

            providerConnection: {
                type: Schema.Types.ObjectId,
                ref: "ProviderConnection",
                // Not required: demo/dev transactions have no real gateway provider.
                // Real gateway transactions always set this.
            },

            amount: {
                type: Number,
                required: true,
                min: 0,
            },

            currency: {
                type: String,
                required: true,
                default: "INR",
            },

            status: {
                type: String,
                enum: ["pending", "authorized", "success", "failed", "cancelled"],
                default: "pending",
                index: true,
            },

            externalPaymentId: {
                type: String,
                trim: true,
            },
            externalOrderId: {
                type: String,
                trim: true,
                index: true,
            },

            razorpayPaymentId: {
                type: String,
                trim: true,
            },
            razorpayOrderId: {
                type: String,
                trim: true,
                index: true,
            },
            razorpayPaymentStatus: {
                type: String,
                trim: true,
            },
            razorpayPaymentMethod: {
                type: String,
                trim: true,
            },
            paymentCapturedAt: Date,
            paymentAuthorizedAt: Date,
            webhookEventId: {
                type: String,
                trim: true,
            },
            paymentFailureReason: {
                type: String,
                trim: true,
            },
            failureCode: {
                type: String,
                trim: true,
            },
            failureDescription: {
                type: String,
                trim: true,
            },

            metadata: {
                type: Schema.Types.Mixed,
            },

            paidAt: Date,
            failedAt: Date,

            isActive: {
                type: Boolean,
                default: true,
            },
        },
        { timestamps: true }
    );

PaymentTransactionSchema.index({ "metadata.orderId": 1, createdAt: -1 });
PaymentTransactionSchema.index(
    { externalPaymentId: 1 },
    {
        unique: true,
        partialFilterExpression: { externalPaymentId: { $type: "string" } },
    }
);


export const PaymentTransactionModel: Model<IPaymentTransactionDocument> =
    mongoose.model<IPaymentTransactionDocument>(
        "PaymentTransaction",
        PaymentTransactionSchema
    );