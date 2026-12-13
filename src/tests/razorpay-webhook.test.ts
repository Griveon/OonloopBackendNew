import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";
import http from "node:http";
import { Types } from "mongoose";
import { PaymentTransactionService } from "../modules/paymenttransaction/services/paymenttransaction.service.js";
import { PaymentTransactionModel } from "../modules/paymenttransaction/models/paymenttransaction.model.js";
import { RazorpayWebhookEventModel } from "../modules/paymenttransaction/models/razorpay-webhook-event.model.js";
import { ProviderConnectionModel } from "../modules/providerconnection/models/providerconnection.model.js";
import app from "../app.js";

const KEY_ID = "rzp_test_webhook_123";
const KEY_SECRET = "secret_key_test_123";
const WEBHOOK_SECRET = "whsec_test_secret_987654";

function signWebhookBody(rawBody: Buffer, secret = WEBHOOK_SECRET) {
    return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

function signPaymentCallback(orderId: string, paymentId: string) {
    return crypto
        .createHmac("sha256", KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");
}

function createHarness(options?: { failDbOnMarkOrderPaidOnce?: boolean; fetchDelayMs?: number }) {
    const userId = new Types.ObjectId().toString();
    const orderId = new Types.ObjectId().toString();
    const methodId = new Types.ObjectId().toString();
    const providerId = new Types.ObjectId().toString();

    const orders = new Map<string, any>([
        [
            orderId,
            {
                _id: new Types.ObjectId(orderId),
                user: new Types.ObjectId(userId),
                totalAmount: 499,
                paymentStatus: "pending",
                status: "pending",
                paymentTransaction: null,
                items: [],
                trackingHistory: [],
                isActive: true,
            },
        ],
    ]);

    const txns = new Map<string, any>();
    const webhookEvents = new Map<string, any>();
    let shouldFailNextOrderPaid = Boolean(options?.failDbOnMarkOrderPaidOnce);

    class TestService extends PaymentTransactionService {
        protected override createRazorpayClient() {
            return {
                payments: {
                    fetch: async (pid: string) => {
                        if (options?.fetchDelayMs) {
                            await new Promise((r) => setTimeout(r, options.fetchDelayMs));
                        }
                        const tx = [...txns.values()].find((t) =>
                            t.externalOrderId ? true : false
                        );
                        return {
                            id: pid,
                            order_id: tx?.externalOrderId || "order_rzp_1",
                            amount: 49900,
                            currency: "INR",
                            status: "captured",
                            method: "upi",
                            created_at: Math.floor(Date.now() / 1000),
                        };
                    },
                },
            };
        }
    }

    const service: any = new TestService();

    const addTransaction = (extOrderId: string, overrides: Record<string, any> = {}): any => {
        const txId = new Types.ObjectId().toString();
        const doc: any = {
            _id: new Types.ObjectId(txId),
            paymentMethod: new Types.ObjectId(methodId),
            providerConnection: new Types.ObjectId(providerId),
            amount: 499,
            currency: "INR",
            status: "pending",
            externalOrderId: extOrderId,
            razorpayOrderId: extOrderId,
            metadata: { userId, orderId },
            isActive: true,
            createdAt: new Date(),
            ...overrides,
        };
        txns.set(txId, doc);
        return doc;
    };

    service.repo = {
        findById: async (id: string) => txns.get(id.toString()) || null,
        findByExternalOrderId: async (extOrderId: string) => {
            const list = [...txns.values()].filter(
                (t) => t.externalOrderId === extOrderId || t.razorpayOrderId === extOrderId
            );
            return list[list.length - 1] || null;
        },
        findOrderById: async (oid: string) => orders.get(oid.toString()) || null,
        hasSuccessfulTransactionForOrder: async (oid: string) =>
            [...txns.values()].some(
                (t) => t.metadata?.orderId?.toString() === oid.toString() && t.status === "success"
            ),
        markSuccess: async (id: string, extPayId?: string, captureMeta?: any) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (t.status !== "success") {
                t.status = "success";
                t.paidAt = captureMeta?.paymentCapturedAt || new Date();
                t.paymentCapturedAt = t.paidAt;
                t.razorpayPaymentStatus = captureMeta?.razorpayPaymentStatus || "captured";
                const pid = captureMeta?.razorpayPaymentId || extPayId;
                if (pid) {
                    t.externalPaymentId = pid;
                    t.razorpayPaymentId = pid;
                }
                if (captureMeta?.razorpayOrderId) t.razorpayOrderId = captureMeta.razorpayOrderId;
                if (captureMeta?.razorpayPaymentMethod) t.razorpayPaymentMethod = captureMeta.razorpayPaymentMethod;
                if (captureMeta?.webhookEventId) t.webhookEventId = captureMeta.webhookEventId;
                delete t.failedAt;
                delete t.paymentFailureReason;
            }
            return t;
        },
        markAuthorized: async (id: string, extPayId?: string, meta?: any) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (t.status !== "success" && t.status !== "failed") {
                t.status = "authorized";
                t.razorpayPaymentStatus = "authorized";
                t.paymentAuthorizedAt = new Date();
                if (extPayId) {
                    t.externalPaymentId = extPayId;
                    t.razorpayPaymentId = extPayId;
                }
                if (meta?.razorpayOrderId) t.razorpayOrderId = meta.razorpayOrderId;
                if (meta?.razorpayPaymentMethod) t.razorpayPaymentMethod = meta.razorpayPaymentMethod;
                if (meta?.webhookEventId) t.webhookEventId = meta.webhookEventId;
            }
            return t;
        },
        markPendingSync: async (id: string, meta?: any) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (!["success", "authorized", "failed"].includes(t.status)) {
                if (meta?.razorpayPaymentStatus) t.razorpayPaymentStatus = meta.razorpayPaymentStatus;
                if (meta?.webhookEventId) t.webhookEventId = meta.webhookEventId;
            }
            return t;
        },
        markFailed: async (id: string, failureMeta?: any) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (t.status !== "success") {
                t.status = "failed";
                t.failedAt = new Date();
                t.razorpayPaymentStatus = failureMeta?.razorpayPaymentStatus || "failed";
                if (failureMeta?.razorpayPaymentId) {
                    t.externalPaymentId = failureMeta.razorpayPaymentId;
                    t.razorpayPaymentId = failureMeta.razorpayPaymentId;
                }
                if (failureMeta?.failureCode) t.failureCode = failureMeta.failureCode;
                if (failureMeta?.failureDescription) t.failureDescription = failureMeta.failureDescription;
                if (failureMeta?.paymentFailureReason) t.paymentFailureReason = failureMeta.paymentFailureReason;
                if (failureMeta?.webhookEventId) t.webhookEventId = failureMeta.webhookEventId;
            }
            return t;
        },
        markOrderPaid: async (oid: string, txId: string, captureMeta?: any) => {
            if (shouldFailNextOrderPaid) {
                shouldFailNextOrderPaid = false;
                throw new Error("Simulated MongoDB write failure");
            }
            const o = orders.get(oid.toString());
            if (!o) return { order: null, paymentStatusChanged: false };
            if (o.paymentStatus === "success") {
                return { order: o, paymentStatusChanged: false };
            }
            o.paymentStatus = "success";
            o.status = "placed";
            o.paymentTransaction = txId;
            o.razorpayPaymentId = captureMeta?.razorpayPaymentId;
            o.razorpayOrderId = captureMeta?.razorpayOrderId;
            o.razorpayPaymentMethod = captureMeta?.razorpayPaymentMethod;
            o.paymentCapturedAt = captureMeta?.paymentCapturedAt || new Date();
            o.webhookEventId = captureMeta?.webhookEventId;
            o.trackingHistory.push({ status: "placed" });
            return { order: o, paymentStatusChanged: true };
        },
        recordOrderPaymentFailure: async (oid: string, reason: string, webhookEventId?: string) => {
            const o = orders.get(oid.toString());
            if (!o || o.paymentStatus === "success") return o;
            o.paymentFailureReason = reason;
            if (webhookEventId) o.webhookEventId = webhookEventId;
            return o;
        },
        claimWebhookEvent: async (params: any) => {
            const existing = webhookEvents.get(params.eventId);
            if (!existing) {
                const doc = { ...params, processingStatus: "processing", attempts: 1 };
                webhookEvents.set(params.eventId, doc);
                return { claimed: true, alreadyProcessed: false, inProgress: false, eventDoc: doc };
            }
            if (existing.processingStatus === "processed" || existing.processingStatus === "ignored") {
                return { claimed: false, alreadyProcessed: true, inProgress: false, eventDoc: existing };
            }
            if (existing.processingStatus === "failed") {
                existing.processingStatus = "processing";
                existing.attempts += 1;
                delete existing.errorMessage;
                return { claimed: true, alreadyProcessed: false, inProgress: false, eventDoc: existing };
            }
            return { claimed: false, alreadyProcessed: false, inProgress: true, eventDoc: existing };
        },
        finalizeWebhookEvent: async (eventId: string, status: string, details?: any) => {
            const doc = webhookEvents.get(eventId);
            if (!doc) return null;
            doc.processingStatus = status;
            if (details) Object.assign(doc, details);
            if (status === "processed" || status === "ignored") {
                doc.processedAt = new Date();
            }
            return doc;
        },
    };

    service.removeOrderedItemsFromCart = async () => {};
    service.sendOrderPaidNotificationToVendors = async () => {};
    service.sendOrderPaidNotificationToDrivers = async () => {};
    service.runInOptionalTransaction = async (fn: any) => await fn(undefined);

    return { service, userId, orderId, providerId, orders, txns, webhookEvents, addTransaction };
}

test("Razorpay Production Webhook Suite (15 Scenarios + HTTP Raw Body Verification)", async (t) => {
    const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const origProviderFindById = ProviderConnectionModel.findById;
    const origClaimCreate = RazorpayWebhookEventModel.create;
    const origTxFindOne = PaymentTransactionModel.findOne;

    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;

    const fakeProvider = {
        _id: new Types.ObjectId(),
        provider: "razorpay",
        isActive: true,
        isDeleted: false,
        credentials: new Map([
            ["keyId", { value: KEY_ID }],
            ["keySecret", { value: KEY_SECRET }],
        ]),
        decryptValue: (v: any) => v.value,
    };
    (ProviderConnectionModel as any).findById = async () => fakeProvider;

    t.after(() => {
        process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
        (ProviderConnectionModel as any).findById = origProviderFindById;
        (RazorpayWebhookEventModel as any).create = origClaimCreate;
        (PaymentTransactionModel as any).findOne = origTxFindOne;
    });

    await t.test("1. Valid payment.captured webhook synchronizes transaction & order", async () => {
        const { service, orderId, orders, webhookEvents, addTransaction } = createHarness();
        const tx = addTransaction("order_rzp_1");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: {
                        id: "pay_cap_1",
                        order_id: "order_rzp_1",
                        amount: 49900,
                        currency: "INR",
                        method: "upi",
                        status: "captured",
                        created_at: 1700000000,
                    },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const sig = signWebhookBody(rawBody);

        const res = await service.handleRazorpayWebhook(payload, rawBody, sig, "evt_cap_1");
        assert.equal(res.success, true);
        assert.equal(res.alreadyProcessed, false);
        assert.equal(tx.status, "success");
        assert.equal(tx.razorpayPaymentId, "pay_cap_1");
        assert.equal(tx.razorpayPaymentMethod, "upi");
        assert.equal(orders.get(orderId).paymentStatus, "success");
        assert.equal(orders.get(orderId).status, "placed");
        assert.equal(orders.get(orderId).webhookEventId, "evt_cap_1");
        assert.equal(webhookEvents.get("evt_cap_1").processingStatus, "processed");
    });

    await t.test("2. Invalid webhook signature is rejected cleanly (service + Express rawBody HTTP endpoint)", async () => {
        const { service, addTransaction } = createHarness();
        addTransaction("order_rzp_2");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_2", order_id: "order_rzp_2", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");

        await assert.rejects(
            () => service.handleRazorpayWebhook(payload, rawBody, "deadbeef_invalid_sig", "evt_bad_sig"),
            /Invalid Razorpay webhook signature/
        );

        // Also verify real Express HTTP route rejects invalid signature and captures rawBody properly
        const server = http.createServer(app);
        await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
        const addr = server.address() as any;
        try {
            const httpRes = await fetch(
                `http://127.0.0.1:${addr.port}/api/v1/paymenttransaction/razorpay/webhook`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "x-razorpay-signature": "invalid_signature",
                        "x-razorpay-event-id": "evt_http_bad",
                    },
                    body: rawBody.toString("utf8"),
                }
            );
            assert.equal(httpRes.status, 400);
            const json: any = await httpRes.json();
            assert.equal(json.success, false);
            assert.equal(json.message, "Invalid Razorpay webhook signature");
        } finally {
            server.close();
        }
    });

    await t.test("3. Duplicate webhook event is acknowledged idempotently without reprocessing", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        addTransaction("order_rzp_3");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_3", order_id: "order_rzp_3", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const sig = signWebhookBody(rawBody);

        const first = await service.handleRazorpayWebhook(payload, rawBody, sig, "evt_dup_3");
        const second = await service.handleRazorpayWebhook(payload, rawBody, sig, "evt_dup_3");

        assert.equal(first.alreadyProcessed, false);
        assert.equal(second.duplicate, true);
        assert.equal(orders.get(orderId).trackingHistory.length, 1);
    });

    await t.test("4. payment.failed webhook stores failure reason/code and does not cancel order", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        const tx = addTransaction("order_rzp_4");

        const payload = {
            event: "payment.failed",
            payload: {
                payment: {
                    entity: {
                        id: "pay_fail_4",
                        order_id: "order_rzp_4",
                        amount: 49900,
                        currency: "INR",
                        status: "failed",
                        error_code: "BAD_REQUEST_ERROR",
                        error_description: "Payment declined by bank",
                        error_reason: "payment_failed",
                    },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const sig = signWebhookBody(rawBody);

        const res = await service.handleRazorpayWebhook(payload, rawBody, sig, "evt_fail_4");
        assert.equal(res.success, true);
        assert.equal(tx.status, "failed");
        assert.equal(tx.failureCode, "BAD_REQUEST_ERROR");
        assert.equal(tx.paymentFailureReason, "payment_failed");
        assert.notEqual(orders.get(orderId).status, "cancelled");
        assert.equal(orders.get(orderId).paymentFailureReason, "payment_failed");
    });

    await t.test("5. payment.authorized webhook records authorization without marking order paid", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        const tx = addTransaction("order_rzp_5");

        const payload = {
            event: "payment.authorized",
            payload: {
                payment: {
                    entity: {
                        id: "pay_auth_5",
                        order_id: "order_rzp_5",
                        amount: 49900,
                        currency: "INR",
                        method: "card",
                        status: "authorized",
                    },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const sig = signWebhookBody(rawBody);

        const res = await service.handleRazorpayWebhook(payload, rawBody, sig, "evt_auth_5");
        assert.equal(res.status, "authorized");
        assert.equal(tx.status, "authorized");
        assert.equal(orders.get(orderId).paymentStatus, "pending");
        assert.equal(orders.get(orderId).status, "pending");
    });

    await t.test("6. order.paid webhook synchronizes order & ignores duplicate after payment.captured", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        addTransaction("order_rzp_6");

        const capPayload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_6", order_id: "order_rzp_6", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const capRaw = Buffer.from(JSON.stringify(capPayload), "utf8");
        await service.handleRazorpayWebhook(capPayload, capRaw, signWebhookBody(capRaw), "evt_cap_6");

        const ordPayload = {
            event: "order.paid",
            payload: {
                order: {
                    entity: { id: "order_rzp_6", amount: 49900, amount_paid: 49900, currency: "INR", status: "paid" },
                },
                payment: {
                    entity: { id: "pay_6", order_id: "order_rzp_6", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const ordRaw = Buffer.from(JSON.stringify(ordPayload), "utf8");
        const res = await service.handleRazorpayWebhook(ordPayload, ordRaw, signWebhookBody(ordRaw), "evt_ord_6");

        assert.equal(res.alreadyProcessed, true);
        assert.equal(orders.get(orderId).trackingHistory.length, 1);
    });

    await t.test("7. Webhook arrives before frontend verification", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        const tx = addTransaction("order_rzp_7");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_7", order_id: "order_rzp_7", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const webhookRes = await service.handleRazorpayWebhook(payload, rawBody, signWebhookBody(rawBody), "evt_7");
        assert.equal(webhookRes.alreadyProcessed, false);

        const verifyRes = await service.verifyOrderPayment({
            transactionId: tx._id.toString(),
            razorpay_order_id: "order_rzp_7",
            razorpay_payment_id: "pay_7",
            razorpay_signature: signPaymentCallback("order_rzp_7", "pay_7"),
        });
        assert.equal(verifyRes.alreadyProcessed, true);
        assert.equal(orders.get(orderId).trackingHistory.length, 1);
    });

    await t.test("8. Frontend verification arrives before webhook", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        const tx = addTransaction("order_rzp_8");

        const verifyRes = await service.verifyOrderPayment({
            transactionId: tx._id.toString(),
            razorpay_order_id: "order_rzp_8",
            razorpay_payment_id: "pay_8",
            razorpay_signature: signPaymentCallback("order_rzp_8", "pay_8"),
        });
        assert.equal(verifyRes.alreadyProcessed, false);

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_8", order_id: "order_rzp_8", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const webhookRes = await service.handleRazorpayWebhook(payload, rawBody, signWebhookBody(rawBody), "evt_8");
        assert.equal(webhookRes.alreadyProcessed, true);
        assert.equal(orders.get(orderId).trackingHistory.length, 1);
    });

    await t.test("9. Simultaneous webhook and frontend verification run safely once", async () => {
        const { service, orderId, orders, addTransaction } = createHarness({ fetchDelayMs: 25 });
        const tx = addTransaction("order_rzp_9");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_9", order_id: "order_rzp_9", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");

        const [verifyRes, webhookRes] = await Promise.all([
            service.verifyOrderPayment({
                transactionId: tx._id.toString(),
                razorpay_order_id: "order_rzp_9",
                razorpay_payment_id: "pay_9",
                razorpay_signature: signPaymentCallback("order_rzp_9", "pay_9"),
            }),
            service.handleRazorpayWebhook(payload, rawBody, signWebhookBody(rawBody), "evt_9"),
        ]);

        assert.equal(verifyRes.success, true);
        assert.equal(webhookRes.success, true);
        assert.equal(orders.get(orderId).trackingHistory.length, 1);
    });

    await t.test("10. Amount mismatch rejects webhook and records failed event", async () => {
        const { service, webhookEvents, addTransaction } = createHarness();
        addTransaction("order_rzp_10");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_10", order_id: "order_rzp_10", amount: 100, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");

        await assert.rejects(
            () => service.handleRazorpayWebhook(payload, rawBody, signWebhookBody(rawBody), "evt_amt_10"),
            /amount mismatch/
        );
        assert.equal(webhookEvents.get("evt_amt_10").processingStatus, "failed");
    });

    await t.test("11. Currency mismatch rejects webhook and records failed event", async () => {
        const { service, webhookEvents, addTransaction } = createHarness();
        addTransaction("order_rzp_11");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_11", order_id: "order_rzp_11", amount: 49900, currency: "USD", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");

        await assert.rejects(
            () => service.handleRazorpayWebhook(payload, rawBody, signWebhookBody(rawBody), "evt_cur_11"),
            /currency mismatch/
        );
        assert.equal(webhookEvents.get("evt_cur_11").processingStatus, "failed");
    });

    await t.test("12. Unknown Razorpay order ID is safely ignored", async () => {
        const { service, webhookEvents } = createHarness();

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_unk", order_id: "order_does_not_exist", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const res = await service.handleRazorpayWebhook(payload, rawBody, signWebhookBody(rawBody), "evt_unk_12");

        assert.equal(res.ignored, true);
        assert.equal(webhookEvents.get("evt_unk_12").processingStatus, "ignored");
    });

    await t.test("13. Already captured payment is never downgraded by delayed failed/authorized/pending webhooks", async () => {
        const { service, addTransaction } = createHarness();
        const tx = addTransaction("order_rzp_13", { status: "success", externalPaymentId: "pay_13" });

        for (const [idx, evt] of ["payment.failed", "payment.authorized", "payment.pending"].entries()) {
            const payload = {
                event: evt,
                payload: {
                    payment: {
                        entity: { id: "pay_13", order_id: "order_rzp_13", amount: 49900, currency: "INR", status: "failed" },
                    },
                },
            };
            const raw = Buffer.from(JSON.stringify(payload), "utf8");
            await service.handleRazorpayWebhook(payload, raw, signWebhookBody(raw), `evt_13_${idx}`);
            assert.equal(tx.status, "success");
        }
    });

    await t.test("14. Failed payment followed by successful second attempt synchronizes order", async () => {
        const { service, orderId, orders, addTransaction } = createHarness();
        const tx1 = addTransaction("order_rzp_14_a");
        const tx2 = addTransaction("order_rzp_14_b");

        const failPayload = {
            event: "payment.failed",
            payload: {
                payment: {
                    entity: { id: "pay_14_a", order_id: "order_rzp_14_a", amount: 49900, currency: "INR", status: "failed", error_reason: "timeout" },
                },
            },
        };
        const failRaw = Buffer.from(JSON.stringify(failPayload), "utf8");
        await service.handleRazorpayWebhook(failPayload, failRaw, signWebhookBody(failRaw), "evt_14_fail");
        assert.equal(tx1.status, "failed");

        const okPayload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_14_b", order_id: "order_rzp_14_b", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const okRaw = Buffer.from(JSON.stringify(okPayload), "utf8");
        const okRes = await service.handleRazorpayWebhook(okPayload, okRaw, signWebhookBody(okRaw), "evt_14_ok");
        assert.equal(okRes.success, true);
        assert.equal(tx2.status, "success");
        assert.equal(orders.get(orderId).paymentStatus, "success");
        assert.equal(orders.get(orderId).status, "placed");
    });

    await t.test("15. Database failure marks event failed and allows subsequent retry to succeed", async () => {
        const { service, orderId, orders, webhookEvents, addTransaction } = createHarness({
            failDbOnMarkOrderPaidOnce: true,
        });
        addTransaction("order_rzp_15");

        const payload = {
            event: "payment.captured",
            payload: {
                payment: {
                    entity: { id: "pay_15", order_id: "order_rzp_15", amount: 49900, currency: "INR", status: "captured" },
                },
            },
        };
        const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
        const sig = signWebhookBody(rawBody);

        // First delivery encounters DB failure -> throws & leaves event failed for retry
        await assert.rejects(
            () => service.handleRazorpayWebhook(payload, rawBody, sig, "evt_15_retry"),
            /Simulated MongoDB write failure/
        );
        assert.equal(webhookEvents.get("evt_15_retry").processingStatus, "failed");

        // Second delivery (Razorpay retry with SAME eventId) succeeds!
        const retryRes = await service.handleRazorpayWebhook(payload, rawBody, sig, "evt_15_retry");
        assert.equal(retryRes.success, true);
        assert.equal(webhookEvents.get("evt_15_retry").processingStatus, "processed");
        assert.equal(webhookEvents.get("evt_15_retry").attempts, 2);
        assert.equal(orders.get(orderId).paymentStatus, "success");
    });
});
