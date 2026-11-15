import { ProductCategoryModel } from "../../productcategories/models/productcategory.model.js";
import { isProductAvailableNow } from "../../vendor/utils/timetominutes.util.js";
import { VendorCategoryModel } from "../../vendorcategory/models/vendorcategory.model.js";
import { ProductModel } from "../models/product.model.js";
import "../../brand/models/brand.model.js";
import { normalizeSearch, getSearchTerms, escapeRegex } from "../utils/productsearch.util.js";
import { appCache } from "../../../utils/cache.util.js";

export class ProductSearchRepository {

    async SearchProducts(
        keyword: string,
        page: number,
        limit: number,
        searchKeywords?: string | string[]
    ) {
        page = Math.max(Number(page) || 1, 1);

        limit = Math.min(
            Math.max(Number(limit) || 20, 1),
            100
        );

        const normalizedKeyword = normalizeSearch(keyword || "");

        let extraKeywords: string[] = [];
        if (searchKeywords) {
            if (Array.isArray(searchKeywords)) {
                extraKeywords = searchKeywords.flatMap((k) =>
                    typeof k === "string" ? k.split(",").map((s) => normalizeSearch(s)).filter(Boolean) : []
                );
            } else if (typeof searchKeywords === "string") {
                extraKeywords = searchKeywords.split(",").map((s) => normalizeSearch(s)).filter(Boolean);
            }
        }

        if (!normalizedKeyword && extraKeywords.length === 0) {
            return {
                products: [],
                total: 0,
                page,
                limit,
                totalPages: 0,
            };
        }

        const skip = (page - 1) * limit;

        const termsSet = new Set<string>();
        if (normalizedKeyword) {
            for (const term of getSearchTerms(normalizedKeyword)) {
                termsSet.add(term);
            }
        }
        for (const extra of extraKeywords) {
            for (const term of getSearchTerms(extra)) {
                termsSet.add(term);
            }
        }

        const searchTerms = Array.from(termsSet);

        console.log(searchTerms);

        const regexTerms = searchTerms.map(
            (term) =>
                new RegExp(
                    escapeRegex(term),
                    "i"
                )
        );
        console.log(regexTerms);

        const categoryRegex = regexTerms;

        const cacheIdentifier = [normalizedKeyword, ...extraKeywords].filter(Boolean).join("_");
        const cacheCatKey = `search_cats_${cacheIdentifier}`;
        let vendorCategoryIds: any[] | undefined = appCache.get(cacheCatKey + "_vc");
        let productCategoryIds: any[] | undefined = appCache.get(cacheCatKey + "_pc");

        if ((!vendorCategoryIds || !productCategoryIds) && categoryRegex.length > 0) {
            const [vendorCategories, productCategories] = await Promise.all([
                VendorCategoryModel.find({
                    isActive: true,
                    $or: categoryRegex.flatMap((regex) => [{ name: regex }]),
                })
                    .select("_id")
                    .lean(),

                ProductCategoryModel.find({
                    isActive: true,
                    $or: categoryRegex.flatMap((regex) => [
                        { "l1Category.name": regex },
                        { "l2Category.name": regex },
                        { "l3Category.name": regex },
                        { "l4Category.name": regex },
                    ]),
                })
                    .select("_id")
                    .lean(),
            ]);

            vendorCategoryIds = vendorCategories.map((category) => category._id);
            productCategoryIds = productCategories.map((category) => category._id);

            appCache.set(cacheCatKey + "_vc", vendorCategoryIds, 300);
            appCache.set(cacheCatKey + "_pc", productCategoryIds, 300);
        } else if (!vendorCategoryIds || !productCategoryIds) {
            vendorCategoryIds = [];
            productCategoryIds = [];
        }

        const productConditions: any[] = [];


        for (const regex of regexTerms) {
            productConditions.push({
                name: regex,
            });

            productConditions.push({
                description: regex,
            });

            productConditions.push({
                slug: regex,
            });

            productConditions.push({
                searchKeywords: regex,
            });

            productConditions.push({
                "variants.sku": regex,
            });

            productConditions.push({
                "attributes.material": regex,
            });

            productConditions.push({
                "attributes.pattern": regex,
            });

            productConditions.push({
                "attributes.sleeveLength": regex,
            });

            productConditions.push({
                "attributes.fit": regex,
            });
        }

        if (vendorCategoryIds.length > 0) {
            productConditions.push({
                category: {
                    $in: vendorCategoryIds,
                },
            });
        }

        if (productCategoryIds.length > 0) {
            productConditions.push({
                productCategory: {
                    $in: productCategoryIds,
                },
            });
        }

        const query: any = {
            isActive: true,
            $or: productConditions,
        };

        const [candidates, total] =
            await Promise.all([
                ProductModel.find(query)
                    .select("_id name searchKeywords isFeatured isTrending")
                    .lean(),

                ProductModel.countDocuments(query),
            ]);

        const fallbackKeyword = extraKeywords[0] ?? "";
        const search: string = normalizedKeyword || fallbackKeyword;

        candidates.sort((a: any, b: any) => {
            const aName =
                String(a.name || "").toLowerCase();

            const bName =
                String(b.name || "").toLowerCase();

            let aScore = 0;
            let bScore = 0;

            if (search) {
                if (aName === search) {
                    aScore += 100;
                }

                if (bName === search) {
                    bScore += 100;
                }

                if (aName.startsWith(search)) {
                    aScore += 50;
                }

                if (bName.startsWith(search)) {
                    bScore += 50;
                }

                if (aName.includes(search)) {
                    aScore += 30;
                }

                if (bName.includes(search)) {
                    bScore += 30;
                }

                const aKeywordsArray: string[] = Array.isArray(a.searchKeywords)
                    ? a.searchKeywords.map((k: any) => String(k || "").toLowerCase())
                    : [];
                const bKeywordsArray: string[] = Array.isArray(b.searchKeywords)
                    ? b.searchKeywords.map((k: any) => String(k || "").toLowerCase())
                    : [];

                if (aKeywordsArray.includes(search)) {
                    aScore += 80;
                }

                if (bKeywordsArray.includes(search)) {
                    bScore += 80;
                }

                if (aKeywordsArray.some((k) => k.startsWith(search))) {
                    aScore += 40;
                }

                if (bKeywordsArray.some((k) => k.startsWith(search))) {
                    bScore += 40;
                }

                const aKeywords = aKeywordsArray.join(" ");
                const bKeywords = bKeywordsArray.join(" ");

                if (aKeywords.includes(search)) {
                    aScore += 25;
                }

                if (bKeywords.includes(search)) {
                    bScore += 25;
                }
            }

            if (a.isFeatured) {
                aScore += 5;
            }

            if (b.isFeatured) {
                bScore += 5;
            }

            if (a.isTrending) {
                aScore += 3;
            }

            if (b.isTrending) {
                bScore += 3;
            }

            return bScore - aScore;
        });

        const paginatedCandidates = candidates.slice(
            skip,
            skip + limit
        );

        let paginatedProducts: any[] = [];

        if (paginatedCandidates.length > 0) {
            const pageIds = paginatedCandidates.map((c) => c._id);
            const fullProducts = await ProductModel.find({
                _id: { $in: pageIds },
            })
                .populate("productCategory")
                .populate("category")
                .populate("unit")
                .populate({
                    path: "attributes.brand",
                })
                .populate({
                    path: "variants.unit",
                    select:
                        "name shortName symbol unitValue",
                })
                .lean();

            const productMap = new Map(
                fullProducts.map((p: any) => [p._id.toString(), p])
            );

            paginatedProducts = paginatedCandidates
                .map((c) => productMap.get(c._id.toString()))
                .filter(Boolean)
                .map((product: any) => ({
                    ...product,
                    customerSellingPrice:
                        product.customerSellingPrice ?? product.price,
                    variants: Array.isArray(product.variants)
                        ? product.variants.map((v: any) => ({
                            ...v,
                            customerSellingPrice:
                                v.customerSellingPrice ?? v.price,
                        }))
                        : product.variants,
                    isAvailableNow: isProductAvailableNow(
                        product.availability
                    ),
                }));
        }


        return {
            products: paginatedProducts,

            total,

            page,

            limit,

            totalPages: Math.ceil(
                total / limit
            ),

            search: normalizedKeyword || (extraKeywords.length > 0 ? extraKeywords.join(", ") : ""),
        };
    }

}