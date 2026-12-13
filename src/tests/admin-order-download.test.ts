import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { Types } from "mongoose";
import {
    AdminOrderExportService,
    buildCsvDocument,
    escapeCsvCell,
    formatBusinessDateString,
    getTodayBusinessRange,
    parseExportDateInput,
} from "../modules/order/services/adminorderexport.service.js";
import { OrderModel } from "../modules/order/models/order.model.js";
import { OrderVendorModel } from "../modules/vendororder/models/vendororder.model.js";
import { VendorProfileModel } from "../modules/vendorprofile/models/vendorprofile.model.js";

function makeChain(result: any) {
    const chain: any = {
        sort: () => chain,
        limit: () => chain,
        populate: () => chain,
        select: () => chain,
        lean: async () => result,
        then: (resolve: any, reject: any) =>
            Promise.resolve(result).then(resolve, reject),
    };
    return chain;
}

test("Admin Order Data Download & Today Default Date Range", async (t) => {
    const origOrderFind = OrderModel.find;
    const origVendorOrderFind = OrderVendorModel.find;
    const origVendorProfileFind = VendorProfileModel.find;
    const origEnvTz = process.env.ADMIN_ORDER_TIMEZONE_OFFSET_MINUTES;

    t.after(() => {
        (OrderModel as any).find = origOrderFind;
        (OrderVendorModel as any).find = origVendorOrderFind;
        (VendorProfileModel as any).find = origVendorProfileFind;
        if (origEnvTz === undefined) {
            delete process.env.ADMIN_ORDER_TIMEZONE_OFFSET_MINUTES;
        } else {
            process.env.ADMIN_ORDER_TIMEZONE_OFFSET_MINUTES = origEnvTz;
        }
    });

    await t.test("1. Omitting fromDate and toDate defaults to Today in business timezone (IST)", () => {
        delete process.env.ADMIN_ORDER_TIMEZONE_OFFSET_MINUTES;

        // 2026-12-07T20:00:00Z = 2026-12-08T01:30:00 IST (already Dec 8 in IST!)
        const sampleNow = new Date("2026-12-07T20:00:00.000Z");
        const todayRange = getTodayBusinessRange(sampleNow);

        assert.equal(formatBusinessDateString(todayRange.fromDate), "2026-12-08");
        assert.equal(formatBusinessDateString(todayRange.toDate), "2026-12-08");
        assert.equal(todayRange.fromDate.toISOString(), "2026-12-07T18:30:00.000Z");
        assert.equal(todayRange.toDate.toISOString(), "2026-12-08T18:29:59.999Z");

        const service = new AdminOrderExportService();
        const filters = service.buildExportFilters({}, "parent", sampleNow);
        assert.equal(filters.fromDate.toISOString(), todayRange.fromDate.toISOString());
        assert.equal(filters.toDate.toISOString(), todayRange.toDate.toISOString());
        assert.equal(filters.format, "xlsx");
        assert.equal(filters.view, "parent");
    });

    await t.test("2. Date parsing supports YYYY-MM-DD, MM/DD/YYYY, and rejects fromDate > toDate", () => {
        delete process.env.ADMIN_ORDER_TIMEZONE_OFFSET_MINUTES;

        const start = parseExportDateInput("2026-12-01", false);
        const end = parseExportDateInput("12/05/2026", true);
        assert.equal(formatBusinessDateString(start), "2026-12-01");
        assert.equal(formatBusinessDateString(end), "2026-12-05");

        const service = new AdminOrderExportService();
        assert.throws(
            () =>
                service.buildExportFilters({
                    fromDate: "2026-12-10",
                    toDate: "2026-12-05",
                }),
            /fromDate cannot be after toDate/
        );
        assert.throws(() => parseExportDateInput("invalid-date", false), /Invalid date/);
    });

    await t.test("3. CSV serializer escapes commas, quotes, and newlines properly", () => {
        assert.equal(escapeCsvCell('Hello, "Admin"'), '"Hello, ""Admin"""');
        const csv = buildCsvDocument(
            ["Order", "Notes"],
            [["ORD-1", "Line 1\nLine 2, Urgent"]]
        );
        assert.ok(csv.startsWith("\uFEFFOrder,Notes\r\n"));
        assert.ok(csv.includes('"Line 1\nLine 2, Urgent"'));
    });

    await t.test("4. exportOrders exports Rider-View CSV & XLSX preserving bucket & own status", async () => {
        const vendorUserId = new Types.ObjectId();
        let capturedQuery: any = null;

        (OrderVendorModel as any).find = (q: any) => {
            capturedQuery = q;
            return makeChain([
                {
                    _id: new Types.ObjectId(),
                    createdAt: new Date("2026-12-07T08:30:00.000Z"),
                    orderNumber: "ORD-501",
                    vendorOrderNumber: "ORD-501-V1",
                    vendorType: "system",
                    vendor: { _id: vendorUserId, firstName: "Store", lastName: "One" },
                    user: { firstName: "Neha", lastName: "Shah", mobileNumber: "9988776655" },
                    driver: {
                        vehicleNumber: "GJ01XX9999",
                        user: { firstName: "Ravi", lastName: "Kumar", mobileNumber: "9000011111" },
                    },
                    status: "shipped",
                    sellerStatus: "handed_to_rider",
                    deliveryStatus: "out_for_delivery",
                    shippingAddress: {
                        addressLine1: "12 MG Road",
                        city: "Ahmedabad",
                        pincode: "380001",
                        phone: "9988776655",
                    },
                    items: [{ name: "Apples, Fresh", quantity: 2 }],
                    subtotal: 200,
                    discount: 10,
                    gstAmount: 10,
                    shippingCharge: 20,
                    totalAmount: 220,
                    paymentMode: "cod",
                    paymentStatus: "pending",
                    deliveredAt: null,
                },
            ]);
        };
        (VendorProfileModel as any).find = () => ({
            select: () => ({
                lean: async () => [{ user: vendorUserId, storeName: "Fresh Market" }],
            }),
        });

        const service = new AdminOrderExportService();

        // CSV Export
        const csvResult = await service.exportOrders(
            {
                format: "csv",
                bucket: "pending",
                fromDate: "2026-12-07",
                toDate: "2026-12-07",
            },
            "rider"
        );

        assert.equal(csvResult.format, "csv");
        assert.equal(csvResult.view, "rider");
        assert.equal(csvResult.fileName, "rider-orders-2026-12-07.csv");
        assert.equal(csvResult.totalRecords, 1);
        assert.equal(csvResult.summary.pendingOrders, 1);
        assert.equal(csvResult.summary.successfulOrders, 0);
        assert.equal(csvResult.summary.totalOrderValue, 220);
        assert.ok(capturedQuery.$and.some((c: any) => c.createdAt));
        assert.ok(csvResult.csv?.includes("ORD-501-V1"));
        assert.ok(csvResult.csv?.includes("out_for_delivery"));
        assert.ok(csvResult.csv?.includes('"Apples, Fresh x2"'));

        // XLSX Export
        const xlsxResult = await service.exportOrders(
            {
                format: "xlsx",
                fromDate: "2026-12-07",
                toDate: "2026-12-07",
            },
            "rider"
        );

        assert.equal(xlsxResult.format, "xlsx");
        assert.equal(xlsxResult.fileName, "rider-orders-2026-12-07.xlsx");
        assert.ok(Buffer.isBuffer(xlsxResult.buffer));
        assert.equal(xlsxResult.buffer!.subarray(0, 2).toString("utf8"), "PK");

        const parsedWb = new ExcelJS.Workbook();
        await parsedWb.xlsx.load(xlsxResult.buffer as any);
        const ws = parsedWb.getWorksheet("Orders");
        assert.ok(ws, "Expected Orders worksheet in XLSX workbook");
        assert.equal(ws!.getRow(1).getCell(1).value, "Admin Rider Orders Export");
        assert.equal(ws!.getRow(12).getCell(3).value, "ORD-501-V1");
    });

    await t.test("5. exportOrders exports Parent-View JSON defaulting from/to today", async () => {
        const orderId = new Types.ObjectId();

        (OrderModel as any).find = () =>
            makeChain([
                {
                    _id: orderId,
                    createdAt: new Date("2026-12-07T09:00:00.000Z"),
                    orderNumber: "ORD-777",
                    orderType: "single_vendor",
                    status: "delivered",
                    user: { firstName: "Meera", lastName: "Joshi", mobileNumber: "9111222333", email: "m@example.com" },
                    shippingAddress: { city: "Surat", pincode: "395001", addressLine1: "4 Ring Rd" },
                    items: [{ name: "Tea", quantity: 1 }],
                    subtotal: 150,
                    discount: 0,
                    gstAmount: 0,
                    shippingCharge: 0,
                    totalAmount: 150,
                    paymentMode: "online",
                    paymentStatus: "success",
                    deliveredAt: new Date("2026-12-07T10:00:00.000Z"),
                },
            ]);
        (OrderVendorModel as any).find = () =>
            makeChain([
                {
                    parentOrder: orderId,
                    vendorOrderNumber: "ORD-777-V1",
                    driver: { user: { firstName: "Suresh", lastName: "Babu" } },
                },
            ]);

        const service = new AdminOrderExportService();
        const result = await service.exportOrders(
            { format: "json" },
            "parent",
            new Date("2026-12-07T12:00:00.000Z")
        );

        assert.equal(result.format, "json");
        assert.equal(result.view, "parent");
        assert.equal(result.fileName, "orders-2026-12-07.json");
        assert.equal(result.totalRecords, 1);
        assert.equal(result.summary.successfulOrders, 1);
        assert.equal(result.rows?.[0]?.orderBucket, "successful");
        assert.equal(result.rows?.[0]?.vendorOrderNumbers, "ORD-777-V1");
        assert.equal(result.rows?.[0]?.ridersSummary, "Suresh Babu");
    });
});
