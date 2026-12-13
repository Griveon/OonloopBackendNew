import type { Document, Types } from "mongoose";

export type WebhookProcessingStatus =
    | "processing"
    | "processed"
    | "ignored"
    | "failed";

export interface IRazorpayWebhookEvent {
    eventId: string;
    eventType: string;
    paymentId?: string;
    razorpayOrderId?: string;
    transactionId?: Types.ObjectId;
    internalOrderId?: Types.ObjectId;
    payload?: Record<string, any>;
    processingStatus: WebhookProcessingStatus;
    processedAt?: Date;
    errorMessage?: string;
    attempts: number;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface IRazorpayWebhookEventDocument
    extends IRazorpayWebhookEvent,
        Document {}
