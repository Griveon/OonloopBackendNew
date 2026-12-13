import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { PaymentTransactionService } from "../modules/paymenttransaction/services/paymenttransaction.service.js";
import { ProviderConnectionModel } from "../modules/providerconnection/models/providerconnection.model.js";

const KEY_ID = "rzp_test_confirm_123";
const KEY_SECRET = "secret_confirm_123";

function createConfirmHarness(razorpayStub: any) {
    const userId = new Types.ObjectId().toString();
    const otherUserId = new Types.ObjectId().toString();
    const orderId = new Types.ObjectId().toString();
    const providerId = new Types.ObjectId().toString();
    const methodId = new Types.ObjectId().toString();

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

    class TestService extends PaymentTransactionService {
        protected override createRazorpayClient() {
            return razorpayStub;
        }
    }

    const service: any = new TestService();

    const addTx = (extOrderId: string, overrides: Record<string, any> = {}) => {
        const id = new Types.ObjectId().toString();
        const doc: any = {
            _id: new Types.ObjectId(id),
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
        txns.set(id, doc);
        return doc;
    };

    service.repo = {
        findById: async (id: string) => txns.get(id.toString()) || null,
        findByOrderId: async (oid: string) =>
            [...txns.values()].filter(
                (t) => t.metadata?.orderId?.toString() === oid.toString()
            ),
        findOrderById: async (oid: string) => orders.get(oid.toString()) || null,
        hasSuccessfulTransactionForOrder: async (oid: string) =>
            [...txns.values()].some(
                (t) =>
                    t.metadata?.orderId?.toString() === oid.toString() &&
                    t.status === "success"
            ),
        markSuccess: async (id: string, extPayId?: string, captureMeta?: any) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (t.status !== "success") {
                t.status = "success";
                t.externalPaymentId = captureMeta?.razorpayPaymentId || extPayId;
                t.razorpayPaymentId = t.externalPaymentId;
                t.razorpayPaymentMethod = captureMeta?.razorpayPaymentMethod;
                t.paymentCapturedAt = captureMeta?.paymentCapturedAt || new Date();
            }
            return t;
        },
        markAuthorized: async (id: string, extPayId?: string) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (t.status !== "success" && t.status !== "failed") {
                t.status = "authorized";
                t.externalPaymentId = extPayId;
                t.razorpayPaymentId = extPayId;
            }
            return t;
        },
        markFailed: async (id: string, failureMeta?: any) => {
            const t = txns.get(id.toString());
            if (!t) return null;
            if (t.status !== "success") {
                t.status = "failed";
                t.paymentFailureReason = failureMeta?.paymentFailureReason;
                t.failureCode = failureMeta?.failureCode;
            }
            return t;
        },
        markOrderPaid: async (oid: string, txId: string, captureMeta?: any) => {
            const o = orders.get(oid.toString());
            if (!o) return { order: null, paymentStatusChanged: false };
            if (o.paymentStatus === "success") {
                return { order: o, paymentStatusChanged: false };
            }
            o.paymentStatus = "success";
            o.status = "placed";
            o.paymentTransaction = txId;
            o.razorpayPaymentId = captureMeta?.razorpayPaymentId;
            o.trackingHistory.push({ status: "placed" });
            return { order: o, paymentStatusChanged: true };
        },
        recordOrderPaymentFailure: async (oid: string, reason: string) => {
            const o = orders.get(oid.toString());
            if (!o || o.paymentStatus === "success") return o;
            o.paymentFailureReason = reason;
            return o;
        },
    };

    service.removeOrderedItemsFromCart = async () => {};
    service.sendOrderPaidNotificationToVendors = async () => {};
    service.sendOrderPaidNotificationToDrivers = async () => {};
    service.runInOptionalTransaction = async (fn: any) => await fn(undefined);

    return { service, userId, otherUserId, orderId, orders, addTx };
}

test("POST /confirm-order (confirmOrderPaymentFromRazorpay)", async (t) => {
    const origFindById = ProviderConnectionModel.findById;
    const origFindOne = ProviderConnectionModel.findOne;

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
    (ProviderConnectionModel as any).findOne = async () => fakeProvider;

    t.after(() => {
        (ProviderConnectionModel as any).findById = origFindById;
        (ProviderConnectionModel as any).findOne = origFindOne;
    });

    await t.test("1. Recovers captured Razorpay payment when user pressed back during countdown (only orderId sent)", async () => {
        const { service, userId, orderId, orders, addTx } = createConfirmHarness({
            orders: {
                fetchPayments: async () => ({
                    items: [
                        {
                            id: "pay_back_btn_1",
                            order_id: "order_rzp_back_1",
                            amount: 49900,
                            currency: "INR",
                            status: "captured",
                            method: "upi",
                            created_at: 1700000000,
                        },
                    ],
                }),
            },
        });

        const tx = addTx("order_rzp_back_1");
        const res = await service.confirmOrderPaymentFromRazorpay({ orderId, userId });

        assert.equal(res.confirmed, true);
        assert.equal(res.alreadyPaid, true);
        assert.equal(res.paymentStatus, "success");
        assert.equal(res.orderStatus, "placed");
        assert.equal(res.razorpayPaymentId, "pay_back_btn_1");
        assert.equal(res.canRetry, false);
        assert.equal(tx.status, "success");
        assert.equal(orders.get(orderId).paymentStatus, "success");
        assert.equal(orders.get(orderId).status, "placed");
    });

    await t.test("2. Auto-captures authorized payment on Razorpay and places order", async () => {
        const { service, userId, orderId, orders, addTx } = createConfirmHarness({
            orders: {
                fetchPayments: async () => ({
                    items: [
                        {
                            id: "pay_auth_cap_1",
                            order_id: "order_rzp_auth_1",
                            amount: 49900,
                            currency: "INR",
                            status: "authorized",
                            method: "card",
                        },
                    ],
                }),
            },
            payments: {
                capture: async (pid: string) => ({
                    id: pid,
                    order_id: "order_rzp_auth_1",
                    amount: 49900,
                    currency: "INR",
                    status: "captured",
                    method: "card",
                    created_at: 1700000000,
                }),
            },
        });

        const tx = addTx("order_rzp_auth_1");
        const res = await service.confirmOrderPaymentFromRazorpay({
            transactionId: tx._id.toString(),
            userId,
        });

        assert.equal(res.confirmed, true);
        assert.equal(res.paymentStatus, "success");
        assert.equal(orders.get(orderId).status, "placed");
    });

    await t.test("3. User pressed back before paying (empty Razorpay payments) -> canRetry: true", async () => {
        const { service, userId, orderId, addTx } = createConfirmHarness({
            orders: {
                fetchPayments: async () => ({ items: [] }),
            },
        });

        addTx("order_rzp_empty_1");
        const res = await service.confirmOrderPaymentFromRazorpay({ orderId, userId });

        assert.equal(res.confirmed, false);
        assert.equal(res.alreadyPaid, false);
        assert.equal(res.paymentStatus, "pending");
        assert.equal(res.canRetry, true);
    });

    await t.test("4. Payment explicitly failed on Razorpay -> updates failed & allows retry", async () => {
        const { service, userId, orderId, orders, addTx } = createConfirmHarness({
            orders: {
                fetchPayments: async () => ({
                    items: [
                        {
                            id: "pay_fail_api_1",
                            status: "failed",
                            error_code: "GATEWAY_ERROR",
                            error_reason: "bank_declined",
                        },
                    ],
                }),
            },
        });

        const tx = addTx("order_rzp_fail_api_1");
        const res = await service.confirmOrderPaymentFromRazorpay({ orderId, userId });

        assert.equal(res.confirmed, false);
        assert.equal(res.paymentStatus, "failed");
        assert.equal(res.canRetry, true);
        assert.equal(tx.status, "failed");
        assert.notEqual(orders.get(orderId).status, "cancelled");
    });

    await t.test("5. Razorpay API timeout returns uncertain: true and refuses duplicate charge (canRetry: false)", async () => {
        const { service, userId, orderId, addTx } = createConfirmHarness({
            orders: {
                fetchPayments: async () => {
                    throw new Error("ETIMEDOUT");
                },
            },
        });

        const tx = addTx("order_rzp_to_1");
        const res = await service.confirmOrderPaymentFromRazorpay({ orderId, userId });

        assert.equal(res.confirmed, false);
        assert.equal(res.uncertain, true);
        assert.equal(res.canRetry, false);
        assert.equal(tx.status, "pending"); // NOT marked failed!
    });

    await t.test("6. Rejects unauthorized user trying to confirm another user's order", async () => {
        const { service, otherUserId, orderId, addTx } = createConfirmHarness({});
        addTx("order_rzp_unauth_1");

        await assert.rejects(
            () => service.confirmOrderPaymentFromRazorpay({ orderId, userId: otherUserId }),
            /Not authorized/
        );
    });
});
