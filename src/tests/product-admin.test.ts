import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { ProductService } from "../modules/product/services/product.service.js";
import {
    adminProductStatusSchema,
    adminBulkProductStatusSchema,
} from "../modules/product/validations/product.validation.js";
import { adminMiddleware, hasAdminRole } from "../middlewares/authmiddleware/admin.middleware.js";
import { UserModel } from "../modules/user/models/user.model.js";

test("Admin Product Management (Editor, Activation/Deactivation, Status Updates)", async (t) => {
    const origUserFindById = UserModel.findById;

    t.after(() => {
        (UserModel as any).findById = origUserFindById;
    });

    await t.test("1. adminMiddleware enforces admin role and rejects non-admin with 403", async () => {
        assert.equal(hasAdminRole({ role: "admin" }), true);
        assert.equal(hasAdminRole({ role: "vendor", roles: ["vendor", "admin"] }), true);
        assert.equal(hasAdminRole({ role: "vendor", roles: ["vendor"] }), false);

        // Non-admin user
        (UserModel as any).findById = () => ({
            select: () => ({
                lean: async () => ({ _id: "u1", role: "vendor", roles: ["vendor"] }),
            }),
        });

        let statusCode = 0;
        let jsonBody: any = null;
        let nextCalled = false;
        await adminMiddleware(
            { user: { id: "u1" } } as any,
            {
                status(code: number) {
                    statusCode = code;
                    return this;
                },
                json(body: any) {
                    jsonBody = body;
                    return this;
                },
            } as any,
            () => {
                nextCalled = true;
            }
        );
        assert.equal(statusCode, 403);
        assert.equal(jsonBody.success, false);
        assert.equal(nextCalled, false);

        // Admin user
        (UserModel as any).findById = () => ({
            select: () => ({
                lean: async () => ({ _id: "u2", role: "admin", roles: ["admin"] }),
            }),
        });
        nextCalled = false;
        await adminMiddleware(
            { user: { id: "u2" } } as any,
            {
                status() {
                    return this;
                },
                json() {
                    return this;
                },
            } as any,
            () => {
                nextCalled = true;
            }
        );
        assert.equal(nextCalled, true);
    });

    await t.test("2. getAdminProducts builds filter & sort correctly across vendors", async () => {
        const service: any = new ProductService();
        let capturedFilter: any = null;
        let capturedSort: any = null;

        const vendorId = new Types.ObjectId().toString();
        const catId = new Types.ObjectId().toString();

        service.repo = {
            findAllForAdmin: async (filter: any, page: number, limit: number, sort: any) => {
                capturedFilter = filter;
                capturedSort = sort;
                return {
                    items: [{ _id: new Types.ObjectId(), name: "Aata", vendorProfile: { storeName: "Kirana" } }],
                    total: 1,
                    page,
                    limit,
                };
            },
        };

        const res = await service.getAdminProducts({
            page: "2",
            limit: "25",
            vendorId,
            category: catId,
            isActive: "false",
            isFeatured: "true",
            search: "aata",
            sortBy: "price",
            sortOrder: "asc",
        });

        assert.equal(res.total, 1);
        assert.equal(res.page, 2);
        assert.equal(res.limit, 25);
        assert.equal(capturedFilter.vendorId, vendorId);
        assert.equal(capturedFilter.category, catId);
        assert.equal(capturedFilter.isActive, false);
        assert.equal(capturedFilter.isFeatured, true);
        assert.ok(Array.isArray(capturedFilter.$or));
        assert.deepEqual(capturedSort, { price: 1, _id: 1 });
    });

    await t.test("3. toggleStatus activates and deactivates products", async () => {
        const productId = new Types.ObjectId().toString();
        const state = { _id: productId, isActive: true };
        const service: any = new ProductService();
        service.repo = {
            findById: async (id: string) => (id === productId ? { ...state } : null),
            update: async (_id: string, data: any) => {
                Object.assign(state, data);
                return { ...state };
            },
        };

        const deactivated = await service.toggleStatus(productId, false);
        assert.equal(deactivated.isActive, false);

        const activated = await service.toggleStatus(productId, true);
        assert.equal(activated.isActive, true);
    });

    await t.test("4. updateProductStatusFlags updates status, isFeatured, isTrending, isMainCatalogProduct", async () => {
        const productId = new Types.ObjectId().toString();
        const state: any = {
            _id: productId,
            isActive: true,
            isFeatured: false,
            isTrending: false,
            isMainCatalogProduct: true,
        };
        const service: any = new ProductService();
        service.repo = {
            findById: async (id: string) => (id === productId ? { ...state } : null),
            update: async (_id: string, data: any) => {
                Object.assign(state, data);
                return { ...state };
            },
            findByIdPopulated: async () => ({ ...state, vendorProfile: { storeName: "Test Store" } }),
        };

        const updated = await service.updateProductStatusFlags(productId, {
            status: "inactive",
            isFeatured: true,
            isTrending: true,
        });

        assert.equal(updated.isActive, false);
        assert.equal(updated.isFeatured, true);
        assert.equal(updated.isTrending, true);
        assert.equal(updated.vendorProfile.storeName, "Test Store");
    });

    await t.test("5. updateAdminProduct updates product via existing ProductService.update and returns populated", async () => {
        const productId = new Types.ObjectId().toString();
        const service: any = new ProductService();
        let updateCalledWith: any = null;

        service.update = async (id: string, data: any) => {
            updateCalledWith = { id, data };
            return { _id: id, ...data };
        };
        service.repo = {
            findByIdPopulated: async (id: string) => ({
                _id: id,
                name: "Updated Name",
                vendorProfile: { storeName: "Shop X" },
            }),
        };

        const res = await service.updateAdminProduct(productId, { name: "Updated Name" });
        assert.equal(updateCalledWith.id, productId);
        assert.equal(res.name, "Updated Name");
        assert.equal(res.vendorProfile.storeName, "Shop X");
    });

    await t.test("6. bulkToggleStatus updates multiple product IDs", async () => {
        const ids = [new Types.ObjectId().toString(), new Types.ObjectId().toString()];
        const service: any = new ProductService();
        service.repo = {
            bulkUpdateActiveStatus: async (productIds: string[], isActive: boolean) => ({
                matchedCount: productIds.length,
                modifiedCount: productIds.length,
                isActive,
            }),
        };

        const res = await service.bulkToggleStatus(ids, false);
        assert.equal(res.matchedCount, 2);
        assert.equal(res.isActive, false);
    });

    await t.test("7. Zod validation schemas validate admin status & bulk status payloads", () => {
        assert.equal(adminProductStatusSchema.safeParse({}).success, false);
        assert.equal(adminProductStatusSchema.safeParse({ status: "active" }).success, true);
        assert.equal(adminProductStatusSchema.safeParse({ isFeatured: true }).success, true);

        assert.equal(
            adminBulkProductStatusSchema.safeParse({
                productIds: [new Types.ObjectId().toString()],
                isActive: false,
            }).success,
            true
        );
        assert.equal(
            adminBulkProductStatusSchema.safeParse({
                productIds: [],
                isActive: false,
            }).success,
            false
        );
    });
});
