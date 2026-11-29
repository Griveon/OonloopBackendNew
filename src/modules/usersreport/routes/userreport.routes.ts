import { Router } from "express";


import {
    authMiddleware,
} from "../../../middlewares/authmiddleware/auth.middleware.js";
import { UserReportController } from "../controller/userreport.controller.js";

const userReportRoutes = Router();

const userReportController =
    new UserReportController();

/**
 * @swagger
 * tags:
 *   name: User Reports
 *   description: Paginated user reports, summary analytics, and CSV export
 */

/**
 * @swagger
 * /api/v1/userreports/users:
 *   get:
 *     summary: Get paginated users report with filters and sorting
 *     tags: [User Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/PageParam"
 *       - $ref: "#/components/parameters/LimitParam"
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, user, vendor, driver]
 *         description: Filter by user role
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, suspended]
 *         description: Filter by account status
 *       - in: query
 *         name: gender
 *         schema:
 *           type: string
 *           enum: [male, female, other]
 *         description: Filter by gender
 *       - in: query
 *         name: isEmailVerified
 *         schema:
 *           type: boolean
 *         description: Filter by email verification status
 *       - in: query
 *         name: fromDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter users created on or after this date (YYYY-MM-DD)
 *       - in: query
 *         name: toDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter users created on or before this date (YYYY-MM-DD)
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, lastLogin, firstName, email]
 *           default: createdAt
 *         description: Field to sort by
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort direction
 *     responses:
 *       200:
 *         description: Users report fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userReportRoutes.get(
    "/users",
    authMiddleware,
    userReportController.getUsersReport
);

/**
 * @swagger
 * /api/v1/userreports/users/summary:
 *   get:
 *     summary: Get aggregated users report summary and recent registrations
 *     tags: [User Reports]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Users report summary fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userReportRoutes.get(
    "/users/summary",
    authMiddleware,
    userReportController.getUsersSummary
);

/**
 * @swagger
 * /api/v1/userreports/users/download:
 *   get:
 *     summary: Download filtered users report as a CSV file
 *     tags: [User Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/SearchParam"
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, user, vendor, driver]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, suspended]
 *       - in: query
 *         name: gender
 *         schema:
 *           type: string
 *           enum: [male, female, other]
 *       - in: query
 *         name: isEmailVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: fromDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: toDate
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: CSV file download
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
userReportRoutes.get(
    "/users/download",
    authMiddleware,
    userReportController.downloadUsersReport
);

export default userReportRoutes;