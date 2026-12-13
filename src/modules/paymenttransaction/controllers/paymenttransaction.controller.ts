import type { Request, Response } from "express";
import { PaymentTransactionService } from "../services/paymenttransaction.service.js";
import { ResponseUtil } from "../../../utils/response.util.js";

type RazorpayWebhookRequest = Request & { rawBody?: Buffer };

export class PaymentTransactionController {
    private service: PaymentTransactionService;

    constructor() {
        this.service = new PaymentTransactionService();
    }

    private getParam(param: string | string[] | undefined): string | null {
        const id = Array.isArray(param) ? param[0] : param;
        return id || null;
    }

    private getHeaderValue(value: string | string[] | undefined): string | null {
        if (Array.isArray(value)) return value[0] || null;
        return value || null;
    }

    create = async (req: Request, res: Response) => {
        try {
            const result = await this.service.createTransaction(req.body);
            return res.status(201).json(ResponseUtil.created("Transaction created", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    createOrderTransaction = async (req: Request, res: Response) => {
        try {
            const result = await this.service.createOrderTransaction(req.body);
            return res.status(201).json(ResponseUtil.created("Transaction created", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    createBookingTransaction = async (req: Request, res: Response) => {
        try {
            const body = { ...req.body, userId: req.user?.id ?? req.body.userId };
            const result = await this.service.createBookingTransaction(body);
            return res.status(201).json(ResponseUtil.created("Transaction created", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    verifyBooking = async (req: Request, res: Response) => {
        try {
            const result = await this.service.verifyBookingPayment(req.body);
            return res.status(200).json(ResponseUtil.success("Booking payment verified", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    createBuyForMeTransaction = async (req: Request, res: Response) => {
        try {
            const body = { ...req.body, userId: req.user?.id ?? req.body.userId };
            const result = await this.service.createBuyForMeTransaction(body);
            return res.status(201).json(ResponseUtil.created("Transaction created", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    verifyBuyForMe = async (req: Request, res: Response) => {
        try {
            const result = await this.service.verifyBuyForMePayment(req.body);
            return res.status(200).json(ResponseUtil.success("Buy For Me payment verified", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    createPreorderTransaction = async (req: Request, res: Response) => {
        try {
            const body = { ...req.body, userId: req.user?.id ?? req.body.userId };
            const result = await this.service.createPreorderTransaction(body);
            return res.status(201).json(ResponseUtil.created("Transaction created", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    verifyPreorder = async (req: Request, res: Response) => {
        try {
            const result = await this.service.verifyPreorderPayment(req.body);
            return res.status(200).json(ResponseUtil.success("Preorder payment verified", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    createManualDeliveryTransaction = async (req: Request, res: Response) => {
        try {
            const body = {
                ...req.body,
                userId: (req as any).user?.id ?? (req as any).user?._id ?? req.body.userId,
            };
            const result = await this.service.createManualDeliveryTransaction(body);
            return res.status(201).json(ResponseUtil.created("Transaction created", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    verifyManualDelivery = async (req: Request, res: Response) => {
        try {
            const result = await this.service.verifyManualDeliveryPayment(req.body);
            return res.status(200).json(ResponseUtil.success("Manual delivery payment verified", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    getAll = async (_: Request, res: Response) => {
        try {
            const result = await this.service.getAll();
            return res.status(200).json(ResponseUtil.success("Fetched successfully", result));
        } catch (error: any) {
            return res.status(500).json(ResponseUtil.serverError(error.message));
        }
    };

    getById = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);

            if (!id) {
                return res.status(400).json(ResponseUtil.badRequest("ID is required"));
            }

            const result = await this.service.getById(id);
            return res.status(200).json(ResponseUtil.success("Fetched successfully", result));
        } catch (error: any) {
            return res.status(404).json(ResponseUtil.notFound(error.message));
        }
    };

    success = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);

            if (!id) {
                return res.status(400).json(ResponseUtil.badRequest("ID is required"));
            }

            const result = await this.service.markSuccess(id, req.body.externalPaymentId);
            return res.status(200).json(ResponseUtil.success("Payment success", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    failed = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);

            if (!id) {
                return res.status(400).json(ResponseUtil.badRequest("ID is required"));
            }

            const result = await this.service.markFailed(id);
            return res.status(200).json(ResponseUtil.success("Payment failed", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    cancel = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);

            if (!id) {
                return res.status(400).json(ResponseUtil.badRequest("ID is required"));
            }

            const result = await this.service.cancel(id);
            return res.status(200).json(ResponseUtil.success("Payment cancelled", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    verify = async (req: Request, res: Response) => {
        try {
            const result = await this.service.verifyPayment(req.body);
            return res.status(200).json(ResponseUtil.success("Payment verified", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    verifyOrder = async (req: Request, res: Response) => {
        try {
            const result = await this.service.verifyOrderPayment(req.body);
            return res.status(200).json(ResponseUtil.success("Order payment verified", result));
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    confirmOrderPayment = async (req: Request, res: Response) => {
        try {
            const { transactionId, orderId } = req.body || {};
            const paramOrderId = this.getParam(req.params.orderId);
            const resolvedOrderId =
                orderId ||
                paramOrderId ||
                (typeof req.query.orderId === "string" ? req.query.orderId : undefined);
            const resolvedTransactionId =
                transactionId ||
                (typeof req.query.transactionId === "string"
                    ? req.query.transactionId
                    : undefined);

            const result = await this.service.confirmOrderPaymentFromRazorpay({
                ...(resolvedTransactionId
                    ? { transactionId: resolvedTransactionId }
                    : {}),
                ...(resolvedOrderId ? { orderId: resolvedOrderId } : {}),
                ...(req.user?.id ? { userId: req.user.id } : {}),
            });

            return res
                .status(200)
                .json(
                    ResponseUtil.success(
                        result?.message || "Payment status checked from Razorpay",
                        result
                    )
                );
        } catch (error: any) {
            return res.status(400).json(ResponseUtil.badRequest(error.message));
        }
    };

    // Public Razorpay server-to-server callback. Do NOT put auth middleware on
    // this endpoint; security comes from x-razorpay-signature validation.
    razorpayWebhook = async (req: RazorpayWebhookRequest, res: Response) => {
        try {
            const signature = this.getHeaderValue(
                req.headers["x-razorpay-signature"]
            );
            const eventIdHeader = this.getHeaderValue(
                req.headers["x-razorpay-event-id"]
            );

            if (!signature) {
                return res.status(400).json(
                    ResponseUtil.badRequest("Razorpay webhook signature is missing")
                );
            }

            if (!req.rawBody) {
                return res.status(400).json(
                    ResponseUtil.badRequest("Razorpay webhook raw body is missing")
                );
            }

            const result = await this.service.handleRazorpayWebhook(
                req.body,
                req.rawBody,
                signature,
                eventIdHeader
            );

            return res.status(200).json(
                ResponseUtil.success("Razorpay webhook processed", result)
            );
        } catch (error: any) {
            console.error("Razorpay webhook error:", error?.message || error);

            const msg = error?.message || "Webhook processing error";
            const isClientValidationError =
                msg === "Invalid Razorpay webhook signature" ||
                msg === "Invalid Razorpay webhook request" ||
                msg.includes("mismatch");

            const status = isClientValidationError ? 400 : 500;

            return res.status(status).json(
                status === 400
                    ? ResponseUtil.badRequest(msg)
                    : ResponseUtil.serverError(msg)
            );
        }
    };
}
