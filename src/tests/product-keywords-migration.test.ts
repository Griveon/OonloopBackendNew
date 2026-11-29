import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import xlsx from "xlsx";
import {
    normalizeProductName,
    cleanAndDeduplicateKeywords,
    extractKeywordsFromValues,
    isMetadataRow,
    runProductKeywordMigration,
} from "../scripts/update-product-search-keywords.js";
import { ProductModel } from "../modules/product/models/product.model.js";

test("normalizeProductName: cleans whitespace, non-breaking spaces, newlines, tabs, and lowercases", () => {
    // Normalization checks
    assert.equal(normalizeProductName("  Aachi Kabab 65 Masala  "), "aachi kabab 65 masala");
    assert.equal(normalizeProductName("cadbury\u00A0 Dairy  milk silk"), "cadbury dairy milk silk");
    assert.equal(normalizeProductName("cadbury\u00C2\u00A0 Dairy  milk silk"), "cadbury dairy milk silk");
    assert.equal(normalizeProductName("Product\twith\nmultiple\r\nspaces"), "product with multiple spaces");
    assert.equal(normalizeProductName(""), "");
    assert.equal(normalizeProductName(null as any), "");
});

test("cleanAndDeduplicateKeywords: trims, deduplicates case-insensitively, and preserves Tamil and casing", () => {
    const raw = [
        "Aachi kabab 65 Masala",
        "  aachikabab65masala  ",
        "aachi kabab 65",
        "AACHI KABAB 65 MASALA", // duplicate (different case)
        "Aachi kabab 65 masalla",
        "Aachi kabab 65 masla",
        "masalla",
        "masla",
        "",
        "   ",
        "ஆட்டுக்கறி Head Meat", // Tamil script
        "aattu kari Head Meat",
        "ஆட்டுக்கறி",
    ];

    const cleaned = cleanAndDeduplicateKeywords(raw);

    assert.deepEqual(cleaned, [
        "Aachi kabab 65 Masala",
        "aachikabab65masala",
        "aachi kabab 65",
        "Aachi kabab 65 masalla",
        "Aachi kabab 65 masla",
        "masalla",
        "masla",
        "ஆட்டுக்கறி Head Meat",
        "aattu kari Head Meat",
        "ஆட்டுக்கறி",
    ]);

    // Ensure first occurrence casing is preserved
    assert.equal(cleaned[0], "Aachi kabab 65 Masala");
    // Ensure duplicate "AACHI KABAB 65 MASALA" was removed
    assert.equal(cleaned.filter((k) => k.toLowerCase() === "aachi kabab 65 masala").length, 1);
});

test("extractKeywordsFromValues: parses comma-separated strings and multiple columns", () => {
    const values = [
        "Aachi kabab 65 Masala, aachikabab65masala, aachi kabab 65",
        "masalla, masla",
        null,
        undefined,
        "aachikabab65masala", // duplicate from column 1
    ];

    const extracted = extractKeywordsFromValues(values);
    assert.deepEqual(extracted, [
        "Aachi kabab 65 Masala",
        "aachikabab65masala",
        "aachi kabab 65",
        "masalla",
        "masla",
    ]);
});

test("isMetadataRow: accurately detects commentary rows vs valid product names", () => {
    assert.equal(isMetadataRow("Oonloop Product Search Keywords", ""), true);
    assert.equal(isMetadataRow("Product rows processed", "Product rows processed"), true);
    assert.equal(isMetadataRow("Columns", "Columns"), true);
    assert.equal(isMetadataRow("Important", "Important"), true);
    assert.equal(isMetadataRow("# This is a comment", ""), true);
    assert.equal(isMetadataRow("// Instructions", ""), true);

    // Real products must NOT be marked as metadata
    assert.equal(isMetadataRow("Aachi kabab 65 Masala", ""), false);
    assert.equal(isMetadataRow("Ami", "Ami"), false);
    assert.equal(isMetadataRow("News Paper - The Hindu", ""), false);
});

test("runProductKeywordMigration: preview mode makes zero DB writes and reports accurate match stats", async () => {
    // Create a temporary test Excel workbook
    const testDir = path.resolve("scratch/test-keywords");
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
    const testExcelPath = path.join(testDir, "test-products.xlsx");

    const testRows = [
        ["PRODUCT NAME", "SEARCH KEYWORDS"],
        ["Product Alpha", "alpha, product alpha, test alpha"],
        ["Product Beta", "beta, product beta"],
        ["Product Ambiguous", "ambiguous kw"],
        ["Product Nonexistent", "nonexistent kw"],
    ];

    const ws = xlsx.utils.aoa_to_sheet(testRows);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, "Search Keywords");
    xlsx.writeFile(wb, testExcelPath);

    // Mock ProductModel.find
    const originalFind = (ProductModel as any).find;
    const originalBulkWrite = (ProductModel as any).bulkWrite;
    const originalUpdateOne = (ProductModel as any).updateOne;

    let bulkWriteCalled = false;
    let updateOneCalled = false;

    const mockDbProducts = [
        {
            _id: new mongoose.Types.ObjectId("600000000000000000000001"),
            name: "Product Alpha",
            slug: "product-alpha",
            searchKeywords: [],
        },
        {
            _id: new mongoose.Types.ObjectId("600000000000000000000002"),
            name: "Product Beta",
            slug: "product-beta",
            searchKeywords: ["old beta kw"],
        },
        // Two products sharing the same name to test ambiguity
        {
            _id: new mongoose.Types.ObjectId("600000000000000000000003"),
            name: "Product Ambiguous",
            slug: "product-ambiguous-1",
            vendorId: new mongoose.Types.ObjectId("500000000000000000000001"),
            searchKeywords: [],
        },
        {
            _id: new mongoose.Types.ObjectId("600000000000000000000004"),
            name: "Product Ambiguous",
            slug: "product-ambiguous-2",
            vendorId: new mongoose.Types.ObjectId("500000000000000000000002"),
            searchKeywords: [],
        },
    ];

    (ProductModel as any).find = () => ({
        lean: async () => mockDbProducts,
    });

    (ProductModel as any).bulkWrite = async () => {
        bulkWriteCalled = true;
        return { modifiedCount: 0 };
    };

    (ProductModel as any).updateOne = async () => {
        updateOneCalled = true;
        return { modifiedCount: 0 };
    };

    try {
        const summary = await runProductKeywordMigration({
            file: testExcelPath,
            preview: true,
            batchSize: 10,
            reportDir: path.join(testDir, "reports"),
            backup: false,
            verbose: false,
            allowAmbiguous: false,
        });

        // Verify that in PREVIEW mode, bulkWrite and updateOne were NEVER called
        assert.equal(bulkWriteCalled, false, "Preview mode must not call bulkWrite");
        assert.equal(updateOneCalled, false, "Preview mode must not call updateOne");

        // Verify summary statistics
        assert.equal(summary.totalParsedProducts, 4);
        assert.equal(summary.successfullyMatched, 2); // Product Alpha & Product Beta
        assert.equal(summary.notFoundInDb, 1); // Product Nonexistent
        assert.equal(summary.ambiguousInDbSkipped, 1); // Product Ambiguous skipped
        assert.equal(summary.successfullyUpdated, 0); // Zero writes
    } finally {
        (ProductModel as any).find = originalFind;
        (ProductModel as any).bulkWrite = originalBulkWrite;
        (ProductModel as any).updateOne = originalUpdateOne;
        // Clean up test file
        if (fs.existsSync(testExcelPath)) fs.unlinkSync(testExcelPath);
    }
});

test("runProductKeywordMigration: apply mode executes atomic $set searchKeywords ONLY and creates backup", async () => {
    const testDir = path.resolve("scratch/test-keywords-apply");
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
    const testExcelPath = path.join(testDir, "test-apply.xlsx");

    const testRows = [
        ["PRODUCT NAME", "SEARCH KEYWORDS"],
        ["Product One", "one, p1, item one"],
        ["Product Two", "two, p2"],
    ];

    const ws = xlsx.utils.aoa_to_sheet(testRows);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, "Search Keywords");
    xlsx.writeFile(wb, testExcelPath);

    const originalFind = (ProductModel as any).find;
    const originalFindById = (ProductModel as any).findById;
    const originalBulkWrite = (ProductModel as any).bulkWrite;

    let capturedBulkOps: any[] = [];

    const mockDbProducts = [
        {
            _id: new mongoose.Types.ObjectId("600000000000000000000011"),
            name: "Product One",
            slug: "product-one",
            searchKeywords: ["old-one"],
            images: [{ url: "https://r2.oonloop.com/orig1.jpg", isPrimary: true }],
            variants: [{ name: "Standard", price: 100 }],
        },
        {
            _id: new mongoose.Types.ObjectId("600000000000000000000012"),
            name: "Product Two",
            slug: "product-two",
            searchKeywords: [],
            images: [{ url: "https://r2.oonloop.com/orig2.jpg", isPrimary: true }],
            variants: [{ name: "Standard", price: 200 }],
        },
    ];

    (ProductModel as any).find = () => ({
        lean: async () => mockDbProducts,
    });

    (ProductModel as any).findById = (id: any) => ({
        select: () => ({
            lean: async () => {
                const found = mockDbProducts.find((p) => String(p._id) === String(id));
                return found
                    ? {
                          ...found,
                          searchKeywords:
                              String(found._id) === "600000000000000000000011"
                                  ? ["one", "p1", "item one"]
                                  : ["two", "p2"],
                      }
                    : null;
            },
        }),
    });

    (ProductModel as any).bulkWrite = async (ops: any[]) => {
        capturedBulkOps = ops;
        return { modifiedCount: ops.length, matchedCount: ops.length };
    };

    try {
        const summary = await runProductKeywordMigration({
            file: testExcelPath,
            preview: false,
            batchSize: 10,
            reportDir: path.join(testDir, "reports"),
            backup: true,
            verbose: false,
            allowAmbiguous: false,
        });

        // 1. Verify bulkWrite was executed
        assert.equal(capturedBulkOps.length, 2);

        // 2. CRITICAL SAFETY CHECK: Verify that the update contains ONLY $set: { searchKeywords: [...] }
        for (const op of capturedBulkOps) {
            assert.ok(op.updateOne, "Must be an updateOne operation");
            assert.ok(op.updateOne.filter._id, "Filter must target _id");
            const updateKeys = Object.keys(op.updateOne.update);
            assert.deepEqual(updateKeys, ["$set"], "Update must only contain $set");

            const setKeys = Object.keys(op.updateOne.update.$set);
            assert.deepEqual(
                setKeys,
                ["searchKeywords"],
                "Update $set must strictly and ONLY modify searchKeywords!"
            );
            assert.ok(Array.isArray(op.updateOne.update.$set.searchKeywords));
        }

        // 3. Verify specific keywords set
        assert.deepEqual(capturedBulkOps[0].updateOne.update.$set.searchKeywords, [
            "one",
            "p1",
            "item one",
        ]);
        assert.deepEqual(capturedBulkOps[1].updateOne.update.$set.searchKeywords, [
            "two",
            "p2",
        ]);

        // 4. Verify summary
        assert.equal(summary.successfullyMatched, 2);
        assert.equal(summary.successfullyUpdated, 2);

        // 5. Verify backup file was created with previous keywords
        assert.ok(summary.backupPath, "Backup file path must be defined");
        assert.ok(fs.existsSync(summary.backupPath!), "Backup file must exist on disk");
        const backupContents = JSON.parse(fs.readFileSync(summary.backupPath!, "utf8"));
        assert.equal(backupContents.length, 2);
        assert.equal(backupContents[0].productName, "Product One");
        assert.deepEqual(backupContents[0].previousSearchKeywords, ["old-one"]);
        assert.deepEqual(backupContents[0].newSearchKeywords, ["one", "p1", "item one"]);
    } finally {
        (ProductModel as any).find = originalFind;
        (ProductModel as any).findById = originalFindById;
        (ProductModel as any).bulkWrite = originalBulkWrite;
        // Clean up test files
        if (fs.existsSync(testExcelPath)) fs.unlinkSync(testExcelPath);
    }
});
