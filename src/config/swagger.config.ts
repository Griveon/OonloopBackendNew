import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import swaggerJsdoc from "swagger-jsdoc";
import type { Options } from "swagger-jsdoc";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const resolvedModuleRoot = path.resolve(currentDir, "..").replace(/\\/g, "/");
const isRunningFromSrc =
    path.basename(resolvedModuleRoot) === "src" &&
    fs.existsSync(path.resolve(resolvedModuleRoot, "modules"));

const baseDir = resolvedModuleRoot;
const fileExt = isRunningFromSrc ? "ts" : "js";

export const swaggerOptions: Options = {
    definition: {
        openapi: "3.0.3",
        info: {
            title: "Oonloop Backend API",
            version: "1.0.0",
            description:
                "Complete OpenAPI 3.0 documentation for the Oonloop modular backend API. " +
                "Supports JWT Bearer authentication via the Authorize button.",
        },
        servers: [
            {
                url: "/",
                description: "Current Server",
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT",
                    description:
                        "Enter your JWT access token (obtained from `/api/v1/auth/login` or `/api/v1/auth/verify-otp`). Example: `Bearer <token>` (Swagger UI prepends `Bearer` automatically).",
                },
            },
            parameters: {
                PageParam: {
                    in: "query",
                    name: "page",
                    required: false,
                    schema: { type: "integer", minimum: 1, default: 1 },
                    description: "Page number for pagination (1-based)",
                },
                LimitParam: {
                    in: "query",
                    name: "limit",
                    required: false,
                    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
                    description: "Number of items per page",
                },
                SearchParam: {
                    in: "query",
                    name: "search",
                    required: false,
                    schema: { type: "string" },
                    description: "Search query string",
                },
                IdPathParam: {
                    in: "path",
                    name: "id",
                    required: true,
                    schema: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0d" },
                    description: "MongoDB ObjectId of the resource",
                },
            },
            schemas: {
                ApiSuccessResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string", example: "Operation successful" },
                        data: {
                            nullable: true,
                            description: "Response payload (varies by endpoint)",
                        },
                    },
                },
                ApiErrorResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string", example: "Bad request" },
                        error: {
                            nullable: true,
                            description: "Optional error details",
                        },
                    },
                },
                ValidationErrorItem: {
                    type: "object",
                    required: ["field", "message"],
                    properties: {
                        field: { type: "string", example: "email" },
                        message: { type: "string", example: "Invalid email address" },
                    },
                },
                ValidationErrorResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string", example: "Validation error" },
                        error: {
                            type: "array",
                            items: { $ref: "#/components/schemas/ValidationErrorItem" },
                        },
                    },
                },
                UnauthorizedErrorResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: false },
                        message: {
                            type: "string",
                            example: "Unauthorized: No token provided",
                        },
                    },
                },
                ForbiddenErrorResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string", example: "Forbidden" },
                    },
                },
                NotFoundErrorResponse: {
                    type: "object",
                    required: ["success", "message"],
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string", example: "Resource not found" },
                    },
                },
                PaginationMeta: {
                    type: "object",
                    required: ["page", "limit", "total", "totalPages"],
                    properties: {
                        page: { type: "integer", example: 1 },
                        limit: { type: "integer", example: 20 },
                        total: { type: "integer", example: 100 },
                        totalPages: { type: "integer", example: 5 },
                    },
                },
                PaginatedResponse: {
                    type: "object",
                    required: ["success", "message", "data", "meta"],
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string", example: "Fetched successfully" },
                        data: {
                            type: "array",
                            items: { type: "object" },
                        },
                        meta: { $ref: "#/components/schemas/PaginationMeta" },
                    },
                },
                UserSummary: {
                    type: "object",
                    properties: {
                        _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0d" },
                        firstName: { type: "string", example: "Aaditya" },
                        lastName: { type: "string", example: "Sharma" },
                        email: { type: "string", format: "email", nullable: true },
                        mobileNumber: { type: "string", example: "9876543210" },
                        role: {
                            type: "string",
                            enum: ["customer", "vendor", "driver", "admin"],
                            example: "customer",
                        },
                        roles: {
                            type: "array",
                            items: { type: "string" },
                            example: ["customer"],
                        },
                        isActive: { type: "boolean", example: true },
                    },
                },
                JwtAuthTokens: {
                    type: "object",
                    properties: {
                        accessToken: {
                            type: "string",
                            example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                        },
                        refreshToken: {
                            type: "string",
                            example: "d9f8a7b6c5e4...",
                        },
                        user: { $ref: "#/components/schemas/UserSummary" },
                    },
                },
                Coordinates: {
                    type: "object",
                    required: ["latitude", "longitude"],
                    properties: {
                        latitude: { type: "number", format: "double", example: 12.8688 },
                        longitude: { type: "number", format: "double", example: 80.0825 },
                    },
                },
                Address: {
                    type: "object",
                    properties: {
                        addressLine1: { type: "string", example: "123 MG Road" },
                        addressLine2: { type: "string", example: "Near Central Mall" },
                        area: { type: "string", example: "Alkapuri" },
                        city: { type: "string", example: "Vadodara" },
                        state: { type: "string", example: "Gujarat" },
                        postalCode: { type: "string", example: "390007" },
                        country: { type: "string", example: "India" },
                        landmark: { type: "string", example: "Opposite City Hospital" },
                        latitude: { type: "number", example: 22.3072 },
                        longitude: { type: "number", example: 73.1812 },
                    },
                },
            },
            responses: {
                BadRequest: {
                    description: "Bad request",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                        },
                    },
                },
                ValidationError: {
                    description: "Validation error",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ValidationErrorResponse" },
                        },
                    },
                },
                Unauthorized: {
                    description: "Unauthorized - Missing or invalid JWT Bearer token",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/UnauthorizedErrorResponse" },
                        },
                    },
                },
                Forbidden: {
                    description: "Forbidden - Insufficient permissions",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ForbiddenErrorResponse" },
                        },
                    },
                },
                NotFound: {
                    description: "Resource not found",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/NotFoundErrorResponse" },
                        },
                    },
                },
                ServerError: {
                    description: "Internal server error",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                        },
                    },
                },
            },
        },
    },
    apis: [
        `${baseDir}/modules/**/routes/**/*.${fileExt}`,
        `${baseDir}/routes/*.${fileExt}`,
    ],
};

export const swaggerSpec = (() => {
    try {
        return swaggerJsdoc(swaggerOptions);
    } catch (error: any) {
        console.warn("[Swagger] Failed to generate OpenAPI spec:", error?.message || error);
        return { ...(swaggerOptions.definition || {}), paths: {} };
    }
})();
