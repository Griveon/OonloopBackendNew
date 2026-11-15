import assert from "node:assert/strict";
import test from "node:test";
import mongoose, { Types } from "mongoose";
import { normalizeSearchKeywords } from "../modules/product/utils/productsearch.util.js";
import { ProductSearchRepository } from "../modules/product/repositories/globalproductsearch.repository.js";
import { ProductRepository } from "../modules/product/repositories/product.repository.js";
import { ProductModel } from "../modules/product/models/product.model.js";
import { VendorProductsRepository } from "../modules/vendor/repositories/vendorproducts.repository.js";
import { VendorProfileModel } from "../modules/vendorprofile/models/vendorprofile.model.js";
import { CategoryProductsRepository } from "../modules/vendor/repositories/categorywiseproducts.repository.js";
import { ProductContainerProductsRepository } from "../modules/productcontainer/repositories/productcontainerproducts.repository.js";
import { ProductContainerModel } from "../modules/productcontainer/models/productcontainer.model.js";
import { ProductContainerType } from "../modules/productcontainer/interfaces/productcontainer.interface.js";
import { ProductService } from "../modules/product/services/product.service.js";
import { VendorCategoryModel } from "../modules/vendorcategory/models/vendorcategory.model.js";
import { ProductCategoryModel } from "../modules/productcategories/models/productcategory.model.js";

test("normalizeSearchKeywords handles strings, arrays, commas, whitespace and deduplication", () => {
    // 1. null / undefined / empty
    assert.deepEqual(normalizeSearchKeywords(null), []);
    assert.deepEqual(normalizeSearchKeywords(undefined), []);
    assert.deepEqual(normalizeSearchKeywords(""), []);

    // 2. comma-separated string
    assert.deepEqual(
        normalizeSearchKeywords("Oil, Cooking Oil, sunflower , "),
        ["oil", "cooking oil", "sunflower"]
    );

    // 3. array of strings
    assert.deepEqual(
        normalizeSearchKeywords(["Atta", "FLOUR", "whole wheat"]),
        ["atta", "flour", "whole wheat"]
    );

    // 4. mixed array with comma-separated entries & duplicate entries
    assert.deepEqual(
        normalizeSearchKeywords(["Oil, Sunflower", "cooking oil", "OIL", ""]),
        ["oil", "sunflower", "cooking oil"]
    );
});

test("ProductSearchRepository.SearchProducts supports searchKeywords parameter and ranks keyword match accurately", async () => {
    const repo = new ProductSearchRepository();
    const originalFind = (ProductModel as any).find;
    const originalCount = (ProductModel as any).countDocuments;
    const originalVCFind = (VendorCategoryModel as any).find;
    const originalPCFind = (ProductCategoryModel as any).find;

    (VendorCategoryModel as any).find = () => ({
        select: () => ({
            lean: async () => [],
        }),
    });

    (ProductCategoryModel as any).find = () => ({
        select: () => ({
            lean: async () => [],
        }),
    });

    const prodAId = new Types.ObjectId();
    const prodBId = new Types.ObjectId();

    const capturedQueries: any[] = [];

    (ProductModel as any).find = (query: any) => {
        capturedQueries.push(query);
        return {
            select: () => ({
                lean: async () => [
                    {
                        _id: prodAId,
                        name: "Generic Cooking Item",
                        searchKeywords: ["oil", "sunflower"],
                        isFeatured: false,
                        isTrending: false,
                    },
                    {
                        _id: prodBId,
                        name: "Refined Oil Bottle",
                        searchKeywords: ["grocery", "kitchen"],
                        isFeatured: false,
                        isTrending: false,
                    },
                ],
            }),
            populate: () => ({
                populate: () => ({
                    populate: () => ({
                        populate: () => ({
                            populate: () => ({
                                lean: async () => [
                                    {
                                        _id: prodAId,
                                        name: "Generic Cooking Item",
                                        searchKeywords: ["oil", "sunflower"],
                                        price: 150,
                                        customerSellingPrice: 150,
                                        availability: { type: "always" },
                                    },
                                    {
                                        _id: prodBId,
                                        name: "Refined Oil Bottle",
                                        searchKeywords: ["grocery", "kitchen"],
                                        price: 180,
                                        customerSellingPrice: 180,
                                        availability: { type: "always" },
                                    },
                                ],
                            }),
                        }),
                    }),
                }),
            }),
        };
    };

    (ProductModel as any).countDocuments = async () => 2;

    try {
        // Test 1: Search using searchKeywords parameter directly
        const resultWithKeywords = await repo.SearchProducts("", 1, 10, "oil, sunflower");
        assert.equal(resultWithKeywords.total, 2);
        assert.ok(capturedQueries[0].$or.length > 0);
        // Verify candidate matching includes searchKeywords condition
        const hasKeywordsCondition = capturedQueries[0].$or.some(
            (cond: any) => cond.searchKeywords instanceof RegExp
        );
        assert.ok(hasKeywordsCondition, "Query $or must check searchKeywords");

        // Test 2: Verify Product A (which has exact match 'oil' in searchKeywords) ranks above Product B
        const searchResult = await repo.SearchProducts("oil", 1, 10);
        assert.equal(searchResult.products.length, 2);
        // Generic Cooking Item has exact 'oil' in searchKeywords, Refined Oil Bottle has 'oil' in name (includes)
        // searchKeywords exact match score is 80 vs name includes score 30
        assert.equal(searchResult.products[0]._id.toString(), prodAId.toString());
    } finally {
        (ProductModel as any).find = originalFind;
        (ProductModel as any).countDocuments = originalCount;
        (VendorCategoryModel as any).find = originalVCFind;
        (ProductCategoryModel as any).find = originalPCFind;
    }
});

test("ProductRepository.searchByVendor includes searchKeywords in $or filter", async () => {
    const repo = new ProductRepository();
    const originalFind = (ProductModel as any).find;
    const originalCount = (ProductModel as any).countDocuments;
    const vendorId = new Types.ObjectId().toString();

    let capturedFilter: any = null;

    (ProductModel as any).find = (filter: any) => {
        capturedFilter = filter;
        return {
            skip: () => ({
                limit: () => ({
                    sort: () => ({
                        lean: async () => [],
                    }),
                }),
            }),
        };
    };

    (ProductModel as any).countDocuments = async () => 0;

    try {
        await repo.searchByVendor(vendorId, "mustard oil", 1, 10);
        assert.equal(capturedFilter.vendorId, vendorId);
        assert.ok(Array.isArray(capturedFilter.$or));
        const orKeys = capturedFilter.$or.map((cond: any) => Object.keys(cond)[0]);
        assert.ok(orKeys.includes("searchKeywords"), "searchByVendor must include searchKeywords in $or");
        assert.ok(orKeys.includes("name"));
        assert.ok(orKeys.includes("description"));
        assert.ok(orKeys.includes("slug"));
    } finally {
        (ProductModel as any).find = originalFind;
        (ProductModel as any).countDocuments = originalCount;
    }
});

test("ProductRepository.searchMainCatalog includes searchKeywords in aggregation match", async () => {
    const repo = new ProductRepository();
    const originalAggregate = (ProductModel as any).aggregate;

    let capturedPipeline: any[] = [];

    (ProductModel as any).aggregate = async (pipeline: any[]) => {
        capturedPipeline = pipeline;
        return [{ items: [], totalCount: [{ count: 0 }] }];
    };

    try {
        await repo.searchMainCatalog("basmati rice", 1, 10);
        const matchStage = capturedPipeline.find(
            (stage: any) => stage.$match && stage.$match.$or
        );
        assert.ok(matchStage, "Pipeline must contain match stage with $or");
        const orConditions = matchStage.$match.$or;
        const keys = orConditions.map((cond: any) => Object.keys(cond)[0]);
        assert.ok(keys.includes("searchKeywords"), "searchMainCatalog $or must include searchKeywords");
        assert.ok(keys.includes("name"));
        assert.ok(keys.includes("brand.name"));
        assert.ok(keys.includes("description"));
    } finally {
        (ProductModel as any).aggregate = originalAggregate;
    }
});

test("VendorProductsRepository.findVendorWithProducts includes searchKeywords in productFilter", async () => {
    const repo = new VendorProductsRepository();
    const originalFindOne = (VendorProfileModel as any).findOne;
    const originalFind = (ProductModel as any).find;
    const originalCount = (ProductModel as any).countDocuments;
    const vendorId = new Types.ObjectId().toString();

    (VendorProfileModel as any).findOne = () => ({
        populate: async () => ({ _id: new Types.ObjectId(), user: new Types.ObjectId(vendorId) }),
    });

    let capturedFilter: any = null;

    (ProductModel as any).find = (filter: any) => {
        capturedFilter = filter;
        return {
            populate: () => ({
                populate: () => ({
                    populate: () => ({
                        populate: () => ({
                            skip: () => ({
                                limit: () => ({
                                    lean: async () => [],
                                }),
                            }),
                        }),
                    }),
                }),
            }),
        };
    };

    (ProductModel as any).countDocuments = async () => 0;

    try {
        await repo.findVendorWithProducts(vendorId, 1, 10, "ghee");
        assert.ok(Array.isArray(capturedFilter.$or));
        const keys = capturedFilter.$or.map((cond: any) => Object.keys(cond)[0]);
        assert.ok(keys.includes("searchKeywords"), "Vendor products search must include searchKeywords in $or");
        assert.ok(keys.includes("name"));
        assert.ok(keys.includes("description"));
        assert.ok(keys.includes("slug"));
    } finally {
        (VendorProfileModel as any).findOne = originalFindOne;
        (ProductModel as any).find = originalFind;
        (ProductModel as any).countDocuments = originalCount;
    }
});

test("CategoryProductsRepository.findRestaurantsByCategory includes searchKeywords in search match", async () => {
    const repo = new CategoryProductsRepository();
    const originalFind = (VendorProfileModel as any).find;
    const originalAggregate = (ProductModel as any).aggregate;
    const originalVCFindOne = (VendorCategoryModel as any).findOne;
    const vendorUserId = new Types.ObjectId();

    (VendorProfileModel as any).find = () => ({
        select: () => ({
            lean: async () => [{ user: vendorUserId, storeName: "Test Diner" }],
        }),
    });

    (VendorCategoryModel as any).findOne = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    let capturedAggregateMatch: any = null;

    (ProductModel as any).aggregate = async (pipeline: any[]) => {
        capturedAggregateMatch = pipeline[0]?.$match;
        return [];
    };

    try {
        await repo.findRestaurantsByCategory(
            undefined,
            28.6139,
            77.209,
            10000,
            "biryani",
            1,
            12
        );

        assert.ok(capturedAggregateMatch);
        const searchConditions = capturedAggregateMatch.$or || [];
        const keys = searchConditions.map((cond: any) => Object.keys(cond)[0]);
        assert.ok(keys.includes("searchKeywords"), "Restaurant search must include searchKeywords in match $or");
        assert.ok(keys.includes("name"));
        assert.ok(keys.includes("description"));
    } finally {
        (VendorProfileModel as any).find = originalFind;
        (ProductModel as any).aggregate = originalAggregate;
        (VendorCategoryModel as any).findOne = originalVCFindOne;
    }
});

test("ProductContainerProductsRepository.getProducts includes searchKeywords in container search", async () => {
    const repo = new ProductContainerProductsRepository();
    const originalFindById = (ProductContainerModel as any).findById;
    const originalFind = (ProductModel as any).find;
    const originalCount = (ProductModel as any).countDocuments;
    const containerId = new Types.ObjectId().toString();

    (ProductContainerModel as any).findById = async () => ({
        type: ProductContainerType.CATEGORY,
        categories: [new Types.ObjectId()],
    });

    let capturedMatch: any = null;

    (ProductModel as any).find = (match: any) => {
        capturedMatch = match;
        return {
            populate: () => ({
                populate: () => ({
                    populate: () => ({
                        sort: () => ({
                            skip: () => ({
                                limit: () => ({
                                    lean: async () => [],
                                }),
                            }),
                        }),
                    }),
                }),
            }),
        };
    };

    (ProductModel as any).countDocuments = async () => 0;

    try {
        await repo.getProducts(containerId, 0, 20, "snack");
        assert.ok(Array.isArray(capturedMatch.$or));
        const keys = capturedMatch.$or.map((cond: any) => Object.keys(cond)[0]);
        assert.ok(keys.includes("searchKeywords"), "Product container search must include searchKeywords");
        assert.ok(keys.includes("name"));
        assert.ok(keys.includes("description"));
        assert.ok(keys.includes("slug"));
    } finally {
        (ProductContainerModel as any).findById = originalFindById;
        (ProductModel as any).find = originalFind;
        (ProductModel as any).countDocuments = originalCount;
    }
});

test("ProductService normalizes searchKeywords on create and update", async () => {
    const service = new ProductService();
    const originalCreate = (service as any).repo.create;
    const originalUpdateOne = (ProductModel as any).updateOne;
    const originalFindById = (service as any).repo.findById;
    const originalExists = (ProductModel as any).exists;
    const originalVCFindById = (VendorCategoryModel as any).findById;

    (ProductModel as any).exists = async () => null;

    (VendorCategoryModel as any).findById = () => ({
        select: () => ({
            lean: async () => null,
        }),
    });

    let createdPayload: any = null;
    (service as any).repo.create = async (payload: any) => {
        createdPayload = payload;
        return payload;
    };

    let updatedPayload: any = null;
    (ProductModel as any).updateOne = async (_filter: any, update: any) => {
        updatedPayload = update;
        return { modifiedCount: 1 };
    };

    const mockProduct = {
        _id: new Types.ObjectId(),
        name: "Test Oil",
        slug: "test-oil",
        searchKeywords: ["oil"],
        variants: [],
    };
    (service as any).repo.findById = async () => mockProduct;

    try {
        // 1. Create with comma-separated string searchKeywords
        await service.create({
            vendorId: new Types.ObjectId(),
            productCategory: new Types.ObjectId(),
            category: new Types.ObjectId(),
            name: "Test Oil",
            searchKeywords: "Cooking Oil, Sunflower , refined",
            images: [],
            videos: [],
            variants: [],
        });
        assert.deepEqual(createdPayload.searchKeywords, [
            "cooking oil",
            "sunflower",
            "refined",
        ]);

        // 2. Update with array with extra spaces and duplicate entries
        await service.update(mockProduct._id.toString(), {
            searchKeywords: ["Pure Ghee", "ghee", "PURE GHEE", ""],
        });
        assert.deepEqual(updatedPayload.$set.searchKeywords, [
            "pure ghee",
            "ghee",
        ]);
    } finally {
        (service as any).repo.create = originalCreate;
        (ProductModel as any).updateOne = originalUpdateOne;
        (service as any).repo.findById = originalFindById;
        (ProductModel as any).exists = originalExists;
        (VendorCategoryModel as any).findById = originalVCFindById;
    }
});
