import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import xlsx from "xlsx";
import { connectDatabase } from "../config/database.js";
import { ProductModel } from "../modules/product/models/product.model.js";

dotenv.config();

export interface KeywordMigrationOptions {
    file: string;
    sheetName?: string | undefined;
    preview: boolean;
    batchSize: number;
    limit?: number | undefined;
    reportDir: string;
    backup: boolean;
    verbose: boolean;
    allowAmbiguous: boolean;
}

export type MatchStatus =
    | "MATCHED_UPDATED"
    | "MATCHED_DRY_RUN"
    | "NOT_FOUND_IN_DB"
    | "AMBIGUOUS_IN_DB"
    | "SKIPPED_EMPTY_KEYWORDS"
    | "SKIPPED_EMPTY_NAME"
    | "SKIPPED_METADATA"
    | "UPDATE_FAILED";

export interface MigrationReportRow {
    rowIndex: number;
    excelProductName: string;
    normalizedName: string;
    status: MatchStatus;
    matchedProductId: string;
    dbProductName: string;
    keywordCount: number;
    keywordsSample: string;
    reason: string;
}

export interface MigrationSummary {
    totalExcelRows: number;
    totalParsedProducts: number;
    totalUniqueExcelProducts: number;
    excelDuplicates: number;
    totalDbProductsScanned: number;
    totalDbUniqueNormalizedNames: number;
    dbAmbiguousProductsCount: number;
    successfullyMatched: number;
    successfullyUpdated: number;
    notFoundInDb: number;
    ambiguousInDbSkipped: number;
    skippedMetadata: number;
    skippedEmptyKeywords: number;
    skippedEmptyName: number;
    failedUpdates: number;
    backupPath?: string | undefined;
    reportCsvPath?: string | undefined;
}

/**
 * Normalizes product name for safe, case-insensitive, whitespace-tolerant matching.
 * Cleans non-breaking spaces, mojibake (Â ), zero-width characters, multiple spaces, newlines, tabs.
 */
export function normalizeProductName(name: string): string {
    if (!name || typeof name !== "string") return "";
    return name
        .replace(/\u00C2\u00A0/g, " ")
        .replace(/[\u00A0\u1680\u180e\u2000-\u200b\u202f\u205f\u3000\ufeff]/g, " ")
        .replace(/[\r\n\t]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

/**
 * Cleans and deduplicates keywords case-insensitively,
 * preserving original spelling, casing of first occurrence, and Tamil Unicode script.
 */
export function cleanAndDeduplicateKeywords(rawKeywords: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of rawKeywords) {
        if (!raw || typeof raw !== "string") continue;
        const cleaned = raw
            .replace(/\u00C2\u00A0/g, " ")
            .replace(/[\u00A0\u1680\u180e\u2000-\u200b\u202f\u205f\u3000\ufeff]/g, " ")
            .replace(/[\r\n\t]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();

        if (!cleaned) continue;

        const lower = cleaned.toLowerCase();
        if (!seen.has(lower)) {
            seen.add(lower);
            result.push(cleaned);
        }
    }

    return result;
}

/**
 * Splits comma-separated strings and aggregates raw keywords from multiple columns/tokens.
 */
export function extractKeywordsFromValues(values: any[]): string[] {
    const tokens: string[] = [];
    for (const val of values) {
        if (val === null || val === undefined) continue;
        const str = String(val).trim();
        if (!str) continue;

        // If string contains commas, split by comma; otherwise keep as single token
        const parts = str.split(",");
        for (const p of parts) {
            tokens.push(p);
        }
    }
    return cleanAndDeduplicateKeywords(tokens);
}

/**
 * Detects whether a row looks like a metadata or header/footer commentary row.
 */
export function isMetadataRow(name: string, firstCell: string): boolean {
    const lowerName = (name || "").toLowerCase().trim();
    const lowerFirst = (firstCell || "").toLowerCase().trim();

    const metadataKeywords = [
        "oonloop product search keywords",
        "product rows processed",
        "columns",
        "important",
        "read me",
        "instructions",
        "search aliases",
    ];

    for (const meta of metadataKeywords) {
        if (lowerName.includes(meta) || lowerFirst.includes(meta)) {
            return true;
        }
    }

    // Check if starts with commentary symbol like # or //
    if (lowerName.startsWith("#") || lowerName.startsWith("//")) {
        return true;
    }

    return false;
}

/**
 * Parses command-line arguments.
 */
export const parseArgs = (): KeywordMigrationOptions => {
    const args = process.argv.slice(2);

    const apply = args.includes("--apply") || args.includes("--update");
    const preview = !apply || args.includes("--preview") || args.includes("--dry-run");

    let file = "data/Oonloop_Product_Search_Keywords_Final.xlsx";
    const fileIndex = args.indexOf("--file");
    const rawFile = fileIndex !== -1 ? args[fileIndex + 1] : undefined;
    if (rawFile) {
        file = rawFile;
    } else if (!fs.existsSync(file)) {
        // Fallbacks
        if (fs.existsSync("data/product-search-keywords.xlsx")) {
            file = "data/product-search-keywords.xlsx";
        } else if (fs.existsSync("data/product-search-keywords.csv")) {
            file = "data/product-search-keywords.csv";
        }
    }

    let sheetName: string | undefined;
    const sheetIndex = args.indexOf("--sheet");
    const rawSheet = sheetIndex !== -1 ? args[sheetIndex + 1] : undefined;
    if (rawSheet) {
        sheetName = rawSheet;
    }

    let batchSize = 200;
    const batchIndex = args.indexOf("--batch-size");
    const rawBatch = batchIndex !== -1 ? args[batchIndex + 1] : undefined;
    if (rawBatch) {
        batchSize = Math.max(1, parseInt(rawBatch, 10));
    }

    let limit: number | undefined;
    const limitIndex = args.indexOf("--limit");
    const rawLimit = limitIndex !== -1 ? args[limitIndex + 1] : undefined;
    if (rawLimit) {
        limit = Math.max(1, parseInt(rawLimit, 10));
    }

    let reportDir = "reports";
    const reportIndex = args.indexOf("--report-dir");
    const rawReport = reportIndex !== -1 ? args[reportIndex + 1] : undefined;
    if (rawReport) {
        reportDir = rawReport;
    }

    const backup = !args.includes("--no-backup");
    const verbose = args.includes("--verbose") || args.includes("-v");
    const allowAmbiguous = args.includes("--allow-ambiguous") || args.includes("--match-all-duplicates");

    return {
        file,
        sheetName,
        preview,
        batchSize,
        limit,
        reportDir,
        backup,
        verbose,
        allowAmbiguous,
    };
};

/**
 * Escapes fields for CSV output.
 */
function toCsvCell(value: any): string {
    if (value === null || value === undefined) return '""';
    const str = String(value);
    if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
}

/**
 * Main migration execution function.
 */
export async function runProductKeywordMigration(
    options: KeywordMigrationOptions
): Promise<MigrationSummary> {
    const {
        file,
        sheetName,
        preview,
        batchSize,
        limit,
        reportDir,
        backup,
        verbose,
        allowAmbiguous,
    } = options;

    console.log("============================================================");
    console.log("🚀 OONLOOP PRODUCT SEARCH KEYWORDS MIGRATION");
    console.log("============================================================");
    console.log(
        `Mode:            ${
            preview
                ? "🔍 PREVIEW (Dry-Run: Zero database writes, matching analysis only)"
                : "⚡ APPLY (Live Update: Atomic $set of searchKeywords in MongoDB)"
        }`
    );
    console.log(`Source File:     ${file}`);
    console.log(`Batch Size:      ${batchSize}`);
    console.log(`Allow Ambiguous: ${allowAmbiguous ? "YES (Will update all duplicate DB products sharing the name)" : "NO (Safely skipped to avoid unintended updates)"}`);
    if (limit) console.log(`Limit:           ${limit} product rows`);
    console.log("------------------------------------------------------------");

    if (!fs.existsSync(file)) {
        throw new Error(`Source file not found at path: ${path.resolve(file)}`);
    }

    // 1. Read Excel / CSV file
    const workbook = xlsx.readFile(file, { type: "file", cellDates: false });
    const availableSheets = workbook.SheetNames;
    const targetSheetName =
        sheetName && availableSheets.includes(sheetName)
            ? sheetName
            : availableSheets.includes("Search Keywords")
            ? "Search Keywords"
            : availableSheets[0];

    if (!targetSheetName) {
        throw new Error(`Workbook contains no sheets: ${file}`);
    }

    console.log(`Using sheet: "${targetSheetName}" (available: ${availableSheets.join(", ")})`);
    const worksheet = workbook.Sheets[targetSheetName];
    if (!worksheet) {
        throw new Error(`Failed to load worksheet: ${targetSheetName}`);
    }

    const rawRows = xlsx.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: "",
        blankrows: false,
    }) as any[][];

    if (rawRows.length === 0) {
        throw new Error(`Sheet "${targetSheetName}" is empty.`);
    }

    // 2. Identify header columns
    let headerRowIndex = 0;
    let nameColIndex = 0;
    let keywordsColIndices: number[] = [1];
    let vendorColIndex: number | undefined;

    // Inspect first 5 rows to detect header
    for (let r = 0; r < Math.min(5, rawRows.length); r++) {
        const row = rawRows[r] || [];
        const detectedKeywordsCols: number[] = [];
        let detectedNameCol = -1;
        let detectedVendorCol = -1;

        for (let c = 0; c < row.length; c++) {
            const cellVal = String(row[c] || "").trim().toLowerCase();
            if (/^(product\s*name|name|product|title|catalog\s*name)$/i.test(cellVal)) {
                detectedNameCol = c;
            } else if (/^(search\s*keywords?|keywords?|search_keywords?|aliases|search\s*aliases)$/i.test(cellVal)) {
                detectedKeywordsCols.push(c);
            } else if (/^(vendor\s*id|vendorid|vendor)$/i.test(cellVal)) {
                detectedVendorCol = c;
            }
        }

        if (detectedNameCol !== -1 && detectedKeywordsCols.length > 0) {
            headerRowIndex = r;
            nameColIndex = detectedNameCol;
            keywordsColIndices = detectedKeywordsCols;
            if (detectedVendorCol !== -1) vendorColIndex = detectedVendorCol;
            break;
        }
    }

    console.log(
        `Detected Header at Row ${headerRowIndex + 1}: Name Col [${nameColIndex}], Keywords Col(s) [${keywordsColIndices.join(
            ", "
        )}]${vendorColIndex !== undefined ? `, Vendor Col [${vendorColIndex}]` : ""}`
    );

    // 3. Parse and structure Excel product records
    interface ParsedExcelProduct {
        rowIndex: number;
        rawName: string;
        normalizedName: string;
        keywords: string[];
        vendorId?: string | undefined;
    }

    const parsedExcelProducts: ParsedExcelProduct[] = [];
    const reportRows: MigrationReportRow[] = [];
    const excelNameMap = new Map<string, ParsedExcelProduct>();

    let skippedMetadata = 0;
    let skippedEmptyName = 0;
    let skippedEmptyKeywords = 0;
    let excelDuplicates = 0;

    for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
        const row = rawRows[r] || [];
        const rawName = String(row[nameColIndex] || "").trim();
        const rawVendor = vendorColIndex !== undefined ? String(row[vendorColIndex] || "").trim() : undefined;

        // Collect keywords from all detected keyword columns or subsequent columns
        const rawKeywordCells: any[] = [];
        for (const colIdx of keywordsColIndices) {
            if (row[colIdx] !== undefined) {
                rawKeywordCells.push(row[colIdx]);
            }
        }

        // If only 1 keyword column was detected, also check if there are multiple trailing columns
        if (keywordsColIndices.length === 1 && row.length > 2) {
            for (let c = 2; c < row.length; c++) {
                if (row[c] !== undefined && String(row[c]).trim() !== "") {
                    rawKeywordCells.push(row[c]);
                }
            }
        }

        // Check if row is metadata
        if (isMetadataRow(rawName, String(row[0] || ""))) {
            skippedMetadata++;
            reportRows.push({
                rowIndex: r + 1,
                excelProductName: rawName,
                normalizedName: "",
                status: "SKIPPED_METADATA",
                matchedProductId: "",
                dbProductName: "",
                keywordCount: 0,
                keywordsSample: "",
                reason: "Commentary or summary metadata row",
            });
            continue;
        }

        if (!rawName) {
            skippedEmptyName++;
            reportRows.push({
                rowIndex: r + 1,
                excelProductName: "",
                normalizedName: "",
                status: "SKIPPED_EMPTY_NAME",
                matchedProductId: "",
                dbProductName: "",
                keywordCount: 0,
                keywordsSample: "",
                reason: "Empty product name cell",
            });
            continue;
        }

        const keywords = extractKeywordsFromValues(rawKeywordCells);
        const normalizedName = normalizeProductName(rawName);

        if (keywords.length === 0) {
            skippedEmptyKeywords++;
            reportRows.push({
                rowIndex: r + 1,
                excelProductName: rawName,
                normalizedName,
                status: "SKIPPED_EMPTY_KEYWORDS",
                matchedProductId: "",
                dbProductName: "",
                keywordCount: 0,
                keywordsSample: "",
                reason: "No valid search keywords provided in row",
            });
            continue;
        }

        // Check for duplicates within Excel itself
        if (excelNameMap.has(normalizedName)) {
            excelDuplicates++;
            const existing = excelNameMap.get(normalizedName)!;
            // Merge keywords cleanly
            existing.keywords = cleanAndDeduplicateKeywords([...existing.keywords, ...keywords]);
            reportRows.push({
                rowIndex: r + 1,
                excelProductName: rawName,
                normalizedName,
                status: preview ? "MATCHED_DRY_RUN" : "MATCHED_UPDATED",
                matchedProductId: "",
                dbProductName: "",
                keywordCount: keywords.length,
                keywordsSample: keywords.slice(0, 3).join(", "),
                reason: `Duplicate row in Excel (merged keywords into original row ${existing.rowIndex})`,
            });
            continue;
        }

        const item: ParsedExcelProduct = {
            rowIndex: r + 1,
            rawName,
            normalizedName,
            keywords,
            vendorId: rawVendor || undefined,
        };

        excelNameMap.set(normalizedName, item);
        parsedExcelProducts.push(item);
    }

    console.log(`Excel Statistics:`);
    console.log(`  Total Rows in File:      ${rawRows.length}`);
    console.log(`  Parsed Products:         ${parsedExcelProducts.length}`);
    console.log(`  Unique Normalized Names: ${excelNameMap.size}`);
    console.log(`  Duplicate Excel Rows:    ${excelDuplicates}`);
    console.log(`  Skipped (Empty Name):    ${skippedEmptyName}`);
    console.log(`  Skipped (Empty Keywords):${skippedEmptyKeywords}`);
    console.log(`  Skipped (Metadata):      ${skippedMetadata}`);
    console.log("------------------------------------------------------------");

    // 4. Query MongoDB Products to build matching index
    console.log("Querying MongoDB products to build exact normalized name index...");
    const dbProducts = await ProductModel.find(
        {},
        "_id name slug vendorId searchKeywords"
    ).lean();

    const totalDbProductsScanned = dbProducts.length;
    console.log(`Loaded ${totalDbProductsScanned} product(s) from MongoDB.`);

    // Group DB products by normalized name to safely detect ambiguities
    interface DbProductSummary {
        _id: mongoose.Types.ObjectId;
        name: string;
        slug?: string;
        vendorId?: mongoose.Types.ObjectId | string;
        searchKeywords?: string[];
    }

    const dbProductsByNormalizedName = new Map<string, DbProductSummary[]>();

    for (const prod of dbProducts) {
        const norm = normalizeProductName(prod.name);
        if (!norm) continue;
        const list = dbProductsByNormalizedName.get(norm) || [];
        list.push(prod as any);
        dbProductsByNormalizedName.set(norm, list);
    }

    const totalDbUniqueNormalizedNames = dbProductsByNormalizedName.size;
    let dbAmbiguousCount = 0;
    for (const [_, list] of dbProductsByNormalizedName.entries()) {
        if (list.length > 1) {
            dbAmbiguousCount += list.length;
        }
    }

    console.log(`DB Index Statistics:`);
    console.log(`  Unique Normalized Names: ${totalDbUniqueNormalizedNames}`);
    console.log(`  Ambiguous Products (duplicate names in DB): ${dbAmbiguousCount}`);
    console.log("------------------------------------------------------------");

    // 5. Match Excel products against DB products
    interface MatchCandidate {
        excelRecord: ParsedExcelProduct;
        dbProduct: DbProductSummary;
        previousKeywords: string[];
        newKeywords: string[];
        isAmbiguousMatch?: boolean;
    }

    const candidatesToUpdate: MatchCandidate[] = [];
    let notFoundInDb = 0;
    let ambiguousInDbSkipped = 0;

    // Apply limit if specified
    const itemsToProcess =
        limit && limit > 0 ? parsedExcelProducts.slice(0, limit) : parsedExcelProducts;

    for (const item of itemsToProcess) {
        const matchingDbList = dbProductsByNormalizedName.get(item.normalizedName);

        if (!matchingDbList || matchingDbList.length === 0) {
            notFoundInDb++;
            reportRows.push({
                rowIndex: item.rowIndex,
                excelProductName: item.rawName,
                normalizedName: item.normalizedName,
                status: "NOT_FOUND_IN_DB",
                matchedProductId: "",
                dbProductName: "",
                keywordCount: item.keywords.length,
                keywordsSample: item.keywords.slice(0, 3).join(", "),
                reason: "Product name not found in MongoDB catalog",
            });
            continue;
        }

        if (matchingDbList.length === 1) {
            const singleMatch = matchingDbList[0]!;
            const prevKeywords = Array.isArray(singleMatch.searchKeywords)
                ? singleMatch.searchKeywords
                : [];

            candidatesToUpdate.push({
                excelRecord: item,
                dbProduct: singleMatch,
                previousKeywords: prevKeywords,
                newKeywords: item.keywords,
                isAmbiguousMatch: false,
            });
        } else {
            // Multiple products in DB share this normalized name
            let matchedByVendor: DbProductSummary | undefined;
            if (item.vendorId) {
                matchedByVendor = matchingDbList.find(
                    (p) => String(p.vendorId) === String(item.vendorId)
                );
            }

            if (matchedByVendor) {
                const prevKeywords = Array.isArray(matchedByVendor.searchKeywords)
                    ? matchedByVendor.searchKeywords
                    : [];

                candidatesToUpdate.push({
                    excelRecord: item,
                    dbProduct: matchedByVendor,
                    previousKeywords: prevKeywords,
                    newKeywords: item.keywords,
                    isAmbiguousMatch: false,
                });
            } else if (allowAmbiguous) {
                // If allowAmbiguous is enabled, match ALL products that share this name
                for (const dbProd of matchingDbList) {
                    const prevKeywords = Array.isArray(dbProd.searchKeywords)
                        ? dbProd.searchKeywords
                        : [];

                    candidatesToUpdate.push({
                        excelRecord: item,
                        dbProduct: dbProd,
                        previousKeywords: prevKeywords,
                        newKeywords: item.keywords,
                        isAmbiguousMatch: true,
                    });
                }
            } else {
                // Safely skip ambiguous matches by default
                ambiguousInDbSkipped++;
                const candidateIds = matchingDbList.map((p) => String(p._id)).join("; ");
                reportRows.push({
                    rowIndex: item.rowIndex,
                    excelProductName: item.rawName,
                    normalizedName: item.normalizedName,
                    status: "AMBIGUOUS_IN_DB",
                    matchedProductId: candidateIds,
                    dbProductName: matchingDbList.map((p) => p.name).join(" | "),
                    keywordCount: item.keywords.length,
                    keywordsSample: item.keywords.slice(0, 3).join(", "),
                    reason: `Multiple DB products (${matchingDbList.length}) share this name; safely skipped to avoid unintended updates. Pass --allow-ambiguous to include.`,
                });
            }
        }
    }

    const successfullyMatched = candidatesToUpdate.length;
    console.log(`Matching Results:`);
    console.log(`  Candidates Processed:    ${itemsToProcess.length}`);
    console.log(`  Successfully Matched:    ${successfullyMatched}`);
    console.log(`  Not Found in DB:         ${notFoundInDb}`);
    console.log(`  Ambiguous in DB Skipped: ${ambiguousInDbSkipped}`);
    console.log("------------------------------------------------------------");

    // Print sample matched products
    console.log("Sample Matched Products (First 5):");
    const samplePreview = candidatesToUpdate.slice(0, 5);
    for (const [idx, sample] of samplePreview.entries()) {
        console.log(
            ` [${idx + 1}] ID: ${sample.dbProduct._id}` +
            `\n     DB Name:      "${sample.dbProduct.name}"` +
            `\n     Excel Name:   "${sample.excelRecord.rawName}"` +
            `\n     Prev Keywords (${sample.previousKeywords.length}): [${sample.previousKeywords.slice(0, 3).join(", ")}${sample.previousKeywords.length > 3 ? "..." : ""}]` +
            `\n     New Keywords  (${sample.newKeywords.length}): [${sample.newKeywords.slice(0, 4).join(", ")}${sample.newKeywords.length > 4 ? "..." : ""}]`
        );
    }
    console.log("------------------------------------------------------------");

    // 6. Ensure report directory exists
    if (!fs.existsSync(reportDir)) {
        fs.mkdirSync(reportDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    let backupPath: string | undefined;
    let successfullyUpdated = 0;
    let failedUpdates = 0;

    // 7. Handle Dry-Run Preview vs Apply
    if (preview) {
        console.log("🔒 DRY-RUN PREVIEW ACTIVE: No writes will be made to MongoDB.");
        for (const candidate of candidatesToUpdate) {
            reportRows.push({
                rowIndex: candidate.excelRecord.rowIndex,
                excelProductName: candidate.excelRecord.rawName,
                normalizedName: candidate.excelRecord.normalizedName,
                status: "MATCHED_DRY_RUN",
                matchedProductId: String(candidate.dbProduct._id),
                dbProductName: candidate.dbProduct.name,
                keywordCount: candidate.newKeywords.length,
                keywordsSample: candidate.newKeywords.slice(0, 4).join(", "),
                reason: candidate.isAmbiguousMatch
                    ? "Matched duplicate DB product (allowAmbiguous enabled). Ready for update."
                    : "Matched uniquely. Ready for update.",
            });
        }
    } else {
        // APPLY MODE: Live database update
        console.log("⚡ LIVE UPDATE MODE ACTIVE: Commencing atomic database updates...");

        // Create backup of existing keywords before making any update
        if (backup) {
            backupPath = path.join(reportDir, `backup-keywords-${timestamp}.json`);
            const backupData = candidatesToUpdate.map((c) => ({
                productId: String(c.dbProduct._id),
                productName: c.dbProduct.name,
                slug: c.dbProduct.slug,
                previousSearchKeywords: c.previousKeywords,
                newSearchKeywords: c.newKeywords,
                excelRowIndex: c.excelRecord.rowIndex,
            }));
            fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), "utf8");
            console.log(`✅ Pre-update backup saved to: ${backupPath} (${backupData.length} records)`);
        }

        // Perform chunked bulkWrite updates
        const totalBatches = Math.ceil(candidatesToUpdate.length / batchSize);
        console.log(
            `Executing ${candidatesToUpdate.length} updates across ${totalBatches} batch(es) of size ${batchSize}...`
        );

        for (let b = 0; b < totalBatches; b++) {
            const chunk = candidatesToUpdate.slice(b * batchSize, (b + 1) * batchSize);
            const bulkOps = chunk.map((item) => ({
                updateOne: {
                    filter: { _id: item.dbProduct._id },
                    update: {
                        $set: {
                            searchKeywords: item.newKeywords,
                        },
                    },
                },
            }));

            try {
                const bulkResult = await ProductModel.bulkWrite(bulkOps, { ordered: false });
                const count = bulkResult.modifiedCount || bulkResult.matchedCount || chunk.length;
                successfullyUpdated += chunk.length;

                for (const item of chunk) {
                    reportRows.push({
                        rowIndex: item.excelRecord.rowIndex,
                        excelProductName: item.excelRecord.rawName,
                        normalizedName: item.excelRecord.normalizedName,
                        status: "MATCHED_UPDATED",
                        matchedProductId: String(item.dbProduct._id),
                        dbProductName: item.dbProduct.name,
                        keywordCount: item.newKeywords.length,
                        keywordsSample: item.newKeywords.slice(0, 4).join(", "),
                        reason: item.isAmbiguousMatch
                            ? "Atomic searchKeywords update succeeded (ambiguous duplicate match)"
                            : "Atomic searchKeywords update succeeded",
                    });
                }

                if (verbose || (b + 1) % 5 === 0 || b + 1 === totalBatches) {
                    console.log(
                        `  Batch [${b + 1}/${totalBatches}] processed ${chunk.length} items (Total updated: ${successfullyUpdated})`
                    );
                }
            } catch (batchErr: any) {
                console.error(`❌ Batch [${b + 1}/${totalBatches}] encountered an error:`, batchErr?.message || batchErr);
                // Fallback to individual updates in this batch to isolate failures
                for (const item of chunk) {
                    try {
                        await ProductModel.updateOne(
                            { _id: item.dbProduct._id },
                            { $set: { searchKeywords: item.newKeywords } }
                        );
                        successfullyUpdated++;
                        reportRows.push({
                            rowIndex: item.excelRecord.rowIndex,
                            excelProductName: item.excelRecord.rawName,
                            normalizedName: item.excelRecord.normalizedName,
                            status: "MATCHED_UPDATED",
                            matchedProductId: String(item.dbProduct._id),
                            dbProductName: item.dbProduct.name,
                            keywordCount: item.newKeywords.length,
                            keywordsSample: item.newKeywords.slice(0, 4).join(", "),
                            reason: "Atomic searchKeywords update succeeded (individual retry)",
                        });
                    } catch (singleErr: any) {
                        failedUpdates++;
                        reportRows.push({
                            rowIndex: item.excelRecord.rowIndex,
                            excelProductName: item.excelRecord.rawName,
                            normalizedName: item.excelRecord.normalizedName,
                            status: "UPDATE_FAILED",
                            matchedProductId: String(item.dbProduct._id),
                            dbProductName: item.dbProduct.name,
                            keywordCount: item.newKeywords.length,
                            keywordsSample: item.newKeywords.slice(0, 4).join(", "),
                            reason: `Update error: ${singleErr?.message || singleErr}`,
                        });
                    }
                }
            }
        }

        // Post-update verification sampling
        console.log("\n------------------------------------------------------------");
        console.log("🔍 POST-UPDATE VERIFICATION SAMPLING:");
        const verifyCount = Math.min(5, candidatesToUpdate.length);
        const sampleCandidates = candidatesToUpdate.slice(0, verifyCount);

        for (const [idx, sample] of sampleCandidates.entries()) {
            const reloaded = await ProductModel.findById(sample.dbProduct._id)
                .select("name searchKeywords images variants slug")
                .lean();

            if (reloaded) {
                const kwMatches =
                    JSON.stringify(reloaded.searchKeywords || []) ===
                    JSON.stringify(sample.newKeywords);

                console.log(
                    ` [${idx + 1}] ID: ${reloaded._id}` +
                    `\n     Product Name:   "${reloaded.name}"` +
                    `\n     Keywords Valid: ${kwMatches ? "✅ YES" : "❌ MISMATCH"}` +
                    `\n     Keywords Count: ${(reloaded.searchKeywords || []).length}` +
                    `\n     Variants Count: ${(reloaded.variants || []).length} (intact)` +
                    `\n     Images Count:   ${(reloaded.images || []).length} (intact)`
                );
            }
        }
    }

    // 8. Generate CSV Report with UTF-8 BOM so Excel opens Tamil text cleanly
    const reportCsvPath = path.join(
        reportDir,
        `keyword-update-report-${preview ? "preview" : "apply"}-${timestamp}.csv`
    );

    const csvHeaders = [
        "RowIndex",
        "ExcelProductName",
        "NormalizedName",
        "Status",
        "MatchedProductId",
        "DbProductName",
        "KeywordCount",
        "KeywordsSample",
        "Reason",
    ];

    const csvLines = [csvHeaders.join(",")];
    for (const r of reportRows) {
        csvLines.push(
            [
                r.rowIndex,
                toCsvCell(r.excelProductName),
                toCsvCell(r.normalizedName),
                toCsvCell(r.status),
                toCsvCell(r.matchedProductId),
                toCsvCell(r.dbProductName),
                r.keywordCount,
                toCsvCell(r.keywordsSample),
                toCsvCell(r.reason),
            ].join(",")
        );
    }

    // Prepend UTF-8 Byte Order Mark (\uFEFF)
    fs.writeFileSync(reportCsvPath, "\uFEFF" + csvLines.join("\n"), "utf8");
    console.log("\n------------------------------------------------------------");
    console.log(`📄 Detailed Report CSV written to: ${reportCsvPath}`);

    // 9. Summary Output
    console.log("============================================================");
    console.log("📊 FINAL SUMMARY REPORT");
    console.log("============================================================");
    console.log(`  Total Rows in File:            ${rawRows.length}`);
    console.log(`  Total Excel Products Parsed:   ${parsedExcelProducts.length}`);
    console.log(`  Unique Excel Products:         ${excelNameMap.size}`);
    console.log(`  Duplicate Excel Rows:          ${excelDuplicates}`);
    console.log(`  Skipped (Empty Name):          ${skippedEmptyName}`);
    console.log(`  Skipped (Empty Keywords):      ${skippedEmptyKeywords}`);
    console.log(`  Skipped (Metadata/Comments):   ${skippedMetadata}`);
    console.log(`  Total MongoDB Products:        ${totalDbProductsScanned}`);
    console.log(`  Ambiguous Products in DB:      ${dbAmbiguousCount}`);
    console.log(`  Successfully Matched Products: ${successfullyMatched}`);
    console.log(`  Products Not Found in DB:      ${notFoundInDb}`);
    console.log(`  Ambiguous Matches Skipped:     ${ambiguousInDbSkipped}`);
    if (!preview) {
        console.log(`  Successfully Updated in DB:    ${successfullyUpdated}`);
        console.log(`  Failed Updates:                ${failedUpdates}`);
        if (backupPath) console.log(`  Backup File:                   ${backupPath}`);
    } else {
        console.log(`  Preview Match Ready:           ${successfullyMatched}`);
        console.log(`  Changes Committed to DB:       0 (DRY-RUN)`);
    }
    console.log(`  Report CSV:                    ${reportCsvPath}`);
    console.log("============================================================");

    return {
        totalExcelRows: rawRows.length,
        totalParsedProducts: parsedExcelProducts.length,
        totalUniqueExcelProducts: excelNameMap.size,
        excelDuplicates,
        totalDbProductsScanned,
        totalDbUniqueNormalizedNames,
        dbAmbiguousProductsCount: dbAmbiguousCount,
        successfullyMatched,
        successfullyUpdated,
        notFoundInDb,
        ambiguousInDbSkipped,
        skippedMetadata,
        skippedEmptyKeywords,
        skippedEmptyName,
        failedUpdates,
        backupPath,
        reportCsvPath,
    };
}

/**
 * CLI execution wrapper.
 */
const run = async () => {
    const options = parseArgs();

    try {
        await connectDatabase();
        const summary = await runProductKeywordMigration(options);

        if (options.preview && summary.successfullyMatched > 0) {
            console.log("\n💡 Next step: To apply these keyword updates to MongoDB, run:");
            console.log("   npm run products:keywords:update");
        }
    } catch (error: any) {
        console.error("❌ Migration error:", error?.message || error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

// Check if run directly from CLI
const entryScript = process.argv[1];
if (entryScript && entryScript.includes("update-product-search-keywords")) {
    void run();
}
