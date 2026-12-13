import type { Request, Response, NextFunction } from "express";
import { UserModel } from "../../modules/user/models/user.model.js";
import { ResponseUtil } from "../../utils/response.util.js";

export function hasAdminRole(user: { role?: unknown; roles?: unknown } | null | undefined): boolean {
    if (!user) return false;
    return (
        user.role === "admin" ||
        (Array.isArray(user.roles) && user.roles.includes("admin"))
    );
}

/**
 * Authorization middleware requiring an authenticated user with "admin" role.
 * Must run after authMiddleware.
 */
export const adminMiddleware = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(ResponseUtil.unauthorized("Unauthorized: No user authenticated"));
        }

        const user = await UserModel.findById(userId)
            .select("role roles isActive")
            .lean();

        if (!user) {
            return res
                .status(404)
                .json(ResponseUtil.notFound("User not found"));
        }

        if (!hasAdminRole(user)) {
            return res
                .status(403)
                .json(ResponseUtil.forbidden("Forbidden: Admin access required"));
        }

        next();
    } catch (error: any) {
        return res
            .status(500)
            .json(ResponseUtil.serverError(error?.message || "Internal server error"));
    }
};
