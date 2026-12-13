import type { Request, Response } from "express";
import { ProductService } from "../services/product.service.js";
import { ResponseUtil } from "../../../utils/response.util.js";
import { escapeRegex } from "../utils/productsearch.util.js";

export class ProductController {
    private service: ProductService;

    constructor() {
        this.service = new ProductService();
    }

    private getParam(param: string | string[] | undefined): string | null {
        const id = Array.isArray(param) ? param[0] : param;
        return id || null;
    }

    create = async (req: Request, res: Response) => {
        try {
            const data = req.body;
            const product = await this.service.create(data);
            return res
                .status(201)
                .json(ResponseUtil.created("Product created successfully", product));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    getAll = async (req: Request, res: Response) => {
        try {
            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;
            const filter = req.query.filter ? JSON.parse(req.query.filter as string) : {};
            const search = (req.query.search as string) || (req.query.searchKeywords as string) || (req.query.keyword as string) || "";

            if (search.trim()) {
                const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
                const searchConditions = [
                    { name: searchRegex },
                    { searchKeywords: searchRegex },
                    { description: searchRegex },
                    { slug: searchRegex },
                ];
                if (filter.$or) {
                    filter.$and = filter.$and || [];
                    filter.$and.push({ $or: filter.$or }, { $or: searchConditions });
                    delete filter.$or;
                } else {
                    filter.$or = searchConditions;
                }
            }

            const products = await this.service.getAll(page, limit, filter);

            return res
                .status(200)
                .json(ResponseUtil.success("Products fetched successfully", products.items));
        } catch (error: any) {
            return res
                .status(500)
                .json(ResponseUtil.serverError(error.message));
        }
    };

    getAllByVendor = async (req: Request, res: Response) => {
        try {
            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;

            const vendorId = req.query.vendorId as string;
            const search = (req.query.search as string) || (req.query.searchKeywords as string) || (req.query.keyword as string) || "";

            if (!vendorId) {
                return res.status(400).json(
                    ResponseUtil.badRequest("vendorId is required")
                );
            }

            const filter = req.query.filter
                ? JSON.parse(req.query.filter as string)
                : {};

            const finalFilter: any = {
                ...filter,
                vendorId,
            };

            if (search.trim()) {
                const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
                finalFilter.$or = [
                    { name: searchRegex },
                    { searchKeywords: searchRegex },
                    { description: searchRegex },
                    { slug: searchRegex },
                ];
            }

            const result = await this.service.getAllByVendor(
                page,
                limit,
                finalFilter
            );

            return res.status(200).json(
                ResponseUtil.paginated(
                    "Products fetched successfully",
                    result.items,
                    result.page,
                    result.limit,
                    result.total
                )
            );
        } catch (error: any) {
            return res.status(500).json(
                ResponseUtil.serverError(error.message)
            );
        }
    };

    getById = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);

            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const userId: any = req.user?.id;

            const product = await this.service.getById(id, userId);

            return res
                .status(200)
                .json(ResponseUtil.success("Product fetched successfully", product));
        } catch (error: any) {
            return res
                .status(404)
                .json(ResponseUtil.notFound(error.message));
        }
    };

    update = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const updatedProduct = await this.service.update(id, req.body);
            return res
                .status(200)
                .json(ResponseUtil.success("Product updated successfully", updatedProduct));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    delete = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            await this.service.delete(id);
            return res
                .status(200)
                .json(ResponseUtil.success("Product deleted successfully", null));
        } catch (error: any) {
            return res
                .status(404)
                .json(ResponseUtil.notFound(error.message));
        }
    };

    toggleStatus = async (req: Request, res: Response) => {
        try {
            const { id }: any = req.params;
            const { isActive } = req.body;

            if (typeof isActive !== "boolean") {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("isActive must be boolean"));
            }

            const product = await this.service.toggleStatus(id, isActive);

            return res
                .status(200)
                .json(ResponseUtil.success("Product status updated", product));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    updateQuantity = async (req: Request, res: Response) => {
        try {
            const { id }: any = req.params;
            const { type, qty, variantId } = req.body;

            if (!["increase", "decrease"].includes(type)) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("type must be increase or decrease"));
            }

            const product = await this.service.updateQuantity(
                id,
                type,
                Number(qty || 0),
                variantId
            );

            return res
                .status(200)
                .json(ResponseUtil.success("Quantity updated", product));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    searchByVendor = async (req: Request, res: Response) => {
        try {
            const vendorId = req.query.vendorId as string;
            const search = (req.query.search as string) || (req.query.searchKeywords as string) || (req.query.keyword as string) || "";

            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;

            if (!vendorId) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("vendorId is required"));
            }

            const result = await this.service.searchByVendor(
                vendorId,
                search,
                page,
                limit
            );

            return res.status(200).json(
                ResponseUtil.paginated(
                    "Products fetched successfully",
                    result.items,
                    result.page,
                    result.limit,
                    result.total
                )
            );
        } catch (error: any) {
            return res
                .status(500)
                .json(ResponseUtil.serverError(error.message));
        }
    };

    searchMainCatalog = async (req: Request, res: Response) => {
        try {
            const search = (req.query.search as string) || (req.query.searchKeywords as string) || (req.query.keyword as string) || "";
            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;

            if (!search.trim()) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("search keyword is required"));
            }

            const result = await this.service.searchMainCatalog(
                search,
                page,
                limit
            );

            return res.status(200).json(
                ResponseUtil.paginated(
                    "Main catalog products fetched successfully",
                    result.items,
                    result.page,
                    result.limit,
                    result.total
                )
            );
        } catch (error: any) {
            return res
                .status(500)
                .json(ResponseUtil.serverError(error.message));
        }
    };

    getRecentProducts = async (req: Request, res: Response) => {
        try {
            const pincode = (req.query.pincode as string) || "";
            const limit = Number(req.query.limit) || 50;

            if (!pincode.trim()) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("pincode is required"));
            }

            const products = await this.service.getRecentProductsByPincode(
                pincode,
                limit
            );

            return res
                .status(200)
                .json(ResponseUtil.success("Recent products fetched successfully", products));
        } catch (error: any) {
            return res
                .status(500)
                .json(ResponseUtil.serverError(error.message));
        }
    };

    getVendorCouponProducts = async (req: Request, res: Response) => {
        try {
            const { couponId } = req.params;

            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;

            const result = await this.service.getVendorCouponProducts(
                couponId,
                page,
                limit
            );

            return res.status(200).json({
                success: true,
                message: "Coupon products fetched successfully",
                data: {
                    coupon: result.coupon,
                    products: result.products,
                },
                pagination: {
                    page: result.page,
                    limit: result.limit,
                    total: result.total,
                    totalPages: Math.ceil(result.total / result.limit),
                },
            });
        } catch (error: any) {
            return res.status(400).json(
                ResponseUtil.badRequest(error.message)
            );
        }
    };

    calculateHandling = async (req: Request, res: Response) => {
        try {
            const sellingPrice = req.body.sellingPrice ?? req.body.price;
            const mrp = req.body.mrp;
            const categoryId = req.body.categoryId ?? req.body.category;

            if (sellingPrice === undefined || mrp === undefined) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("sellingPrice and mrp are required"));
            }

            const calculation = await this.service.calculateHandling(
                sellingPrice,
                mrp,
                categoryId
            );

            return res
                .status(200)
                .json(ResponseUtil.success("Product handling calculated successfully", calculation));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    recordView = async (req: Request, res: Response) => {
        try {
            const productId = this.getParam(req.params.productId);
            if (!productId) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("Product ID is required"));
            }

            const result = await this.service.recordView(productId);
            return res
                .status(200)
                .json(ResponseUtil.success("Product view recorded successfully", result));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    getMostViewed = async (req: Request, res: Response) => {
        try {
            const result = await this.service.getMostViewed(req.query);

            return res.status(200).json({
                success: true,
                message: "Most viewed products fetched successfully",
                data: result.items,
                meta: {
                    page: result.page,
                    limit: result.limit,
                    total: result.total,
                    totalPages: result.totalPages,
                },
            });
        } catch (error: any) {
            return res
                .status(500)
                .json(ResponseUtil.serverError(error.message));
        }
    };

    getMostBought = async (req: Request, res: Response) => {
        try {
            const result = await this.service.getMostBought(req.query);

            return res.status(200).json({
                success: true,
                message: "Most bought products fetched successfully",
                data: result.items,
                meta: {
                    page: result.page,
                    limit: result.limit,
                    total: result.total,
                    totalPages: result.totalPages,
                },
            });
        } catch (error: any) {
            return res
                .status(500)
                .json(ResponseUtil.serverError(error.message));
        }
    };

    activate = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const product = await this.service.toggleStatus(id, true);
            return res
                .status(200)
                .json(ResponseUtil.success("Product activated successfully", product));
        } catch (error: any) {
            const status = error.message === "Product not found" ? 404 : 400;
            return res
                .status(status)
                .json(
                    status === 404
                        ? ResponseUtil.notFound(error.message)
                        : ResponseUtil.badRequest(error.message)
                );
        }
    };

    deactivate = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const product = await this.service.toggleStatus(id, false);
            return res
                .status(200)
                .json(ResponseUtil.success("Product deactivated successfully", product));
        } catch (error: any) {
            const status = error.message === "Product not found" ? 404 : 400;
            return res
                .status(status)
                .json(
                    status === 404
                        ? ResponseUtil.notFound(error.message)
                        : ResponseUtil.badRequest(error.message)
                );
        }
    };

    adminGetAll = async (req: Request, res: Response) => {
        try {
            const result = await this.service.getAdminProducts(req.query);
            return res.status(200).json(
                ResponseUtil.paginated(
                    "Admin products fetched successfully",
                    result.items,
                    result.page,
                    result.limit,
                    result.total
                )
            );
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };

    adminGetById = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const product = await this.service.getAdminProductById(id);
            return res
                .status(200)
                .json(ResponseUtil.success("Admin product fetched successfully", product));
        } catch (error: any) {
            const status = error.message === "Product not found" ? 404 : 400;
            return res
                .status(status)
                .json(
                    status === 404
                        ? ResponseUtil.notFound(error.message)
                        : ResponseUtil.badRequest(error.message)
                );
        }
    };

    adminUpdate = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const updated = await this.service.updateAdminProduct(id, req.body);
            return res
                .status(200)
                .json(ResponseUtil.success("Product updated successfully by admin", updated));
        } catch (error: any) {
            const status = error.message === "Product not found" ? 404 : 400;
            return res
                .status(status)
                .json(
                    status === 404
                        ? ResponseUtil.notFound(error.message)
                        : ResponseUtil.badRequest(error.message)
                );
        }
    };

    adminUpdateStatus = async (req: Request, res: Response) => {
        try {
            const id = this.getParam(req.params.id);
            if (!id) {
                return res
                    .status(400)
                    .json(ResponseUtil.badRequest("ID is required"));
            }

            const updated = await this.service.updateProductStatusFlags(id, req.body);
            return res
                .status(200)
                .json(ResponseUtil.success("Product status updated successfully", updated));
        } catch (error: any) {
            const status = error.message === "Product not found" ? 404 : 400;
            return res
                .status(status)
                .json(
                    status === 404
                        ? ResponseUtil.notFound(error.message)
                        : ResponseUtil.badRequest(error.message)
                );
        }
    };

    adminBulkStatus = async (req: Request, res: Response) => {
        try {
            const { productIds, isActive } = req.body;
            const result = await this.service.bulkToggleStatus(productIds, isActive);
            return res
                .status(200)
                .json(ResponseUtil.success("Bulk product status updated successfully", result));
        } catch (error: any) {
            return res
                .status(400)
                .json(ResponseUtil.badRequest(error.message));
        }
    };
}
