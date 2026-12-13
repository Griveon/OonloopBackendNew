import mongoose, { Schema, type Model } from "mongoose";
import type { IRazorpayWebhookEventDocument } from "../interfaces/razorpay-webhook-event.interface.js";

const RazorpayWebhookEventSchema: Schema<IRazorpayWebhookEventDocument> =
    new Schema(
        {
            eventId: {
                type: String,
                required: true,
                unique: true,
                trim: true,
                index: true,
            },
            eventType: {
                type: String,
                required: true,
                trim: true,
                index: true,
            },
            paymentId: {
                type: String,
                trim: true,
                index: true,
            },
            razorpayOrderId: {
                type: String,
                trim: true,
                index: true,
            },
            transactionId: {
                type: Schema.Types.ObjectId,
                ref: "PaymentTransaction",
                index: true,
            },
            internalOrderId: {
                type: Schema.Types.ObjectId,
                ref: "Order",
                index: true,
            },
            payload: {
                type: Schema.Types.Mixed,
            },
            processingStatus: {
                type: String,
                enum: ["processing", "processed", "ignored", "failed"],
                default: "processing",
                index: true,
            },
            processedAt: Date,
            errorMessage: {
                type: String,
                trim: true,
            },
            attempts: {
                type: Number,
                default: 1,
                min: 1,
            },
        },
        { timestamps: true }
    );

export const RazorpayWebhookEventModel: Model<IRazorpayWebhookEventDocument> =
    mongoose.model<IRazorpayWebhookEventDocument>(
        "RazorpayWebhookEvent",
        RazorpayWebhookEventSchema
    );
