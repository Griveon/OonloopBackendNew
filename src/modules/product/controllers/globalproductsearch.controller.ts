import type { Request, Response } from "express";
import { ProductSearchService } from "../services/globalproductsearch.service.js";

export class ProductSearchController {

    private service = new ProductSearchService();

    SearchProducts = async (
        req: Request,
        res: Response
    ) => {
        try {
            const rawKeyword = String(
                req.query.keyword ||
                req.query.search ||
                req.query.q ||
                ""
            ).trim();

            const searchKeywordsQuery = req.query.searchKeywords as (string | string[] | undefined);

            const page =
                Number(req.query.page || 1);

            const limit =
                Number(req.query.limit || 20);

            if (!rawKeyword && !searchKeywordsQuery) {
                return res.status(400).json({
                    success: false,
                    message: "Keyword is required",
                });
            }

            const result =
                await this.service.SearchProducts(
                    rawKeyword,
                    page,
                    limit,
                    searchKeywordsQuery
                );

            return res.status(200).json({
                success: true,
                ...result,
            });

        } catch (error) {

            return res.status(500).json({
                success: false,
                message: "Failed to search products",
                error,
            });

        }
    };
}