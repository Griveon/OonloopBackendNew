import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";

import path from "path";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.config.js";
import { performanceMonitor } from "./middlewares/performance.middleware.js";

import appRoutes from "./routes/app.routes.js";
import appVersionRoutes from "./modules/appversions/routes/appversion.routes.js";
// import { migrate } from "./productrunscript.js";

const app = express();
app.use(performanceMonitor);

/**
 * Static mock assets (dev/demo) — served before helmet so cross-origin image
 * loads from the app aren't blocked. e.g. GET /mock-assets/qrcode.jpeg
 */
app.use(
    "/mock-assets",
    express.static(path.resolve(process.cwd(), "src/mock_assets"))
);

/**
 * Swagger / OpenAPI 3.0 Documentation
 * Mounted before helmet() so Swagger UI assets & inline scripts are not blocked by default CSP.
 */
app.get("/api-docs.json", (_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.send(swaggerSpec);
});

app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
        explorer: true,
        swaggerOptions: {
            persistAuthorization: true,
            displayRequestDuration: true,
            docExpansion: "none",
            filter: true,
        },
        customSiteTitle: "Oonloop Backend API Docs",
    })
);

/**
 * Security
 */
app.use(helmet());
app.use(cors());

/**
 * Performance
 */
app.use(compression());

/**
 * Body parsing
 */
/**
 * Body parsing (🔥 increase limit)
 */
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
/**
 * Routes
 */

app.use("/api/v1", appRoutes);
app.use("/app-version", appVersionRoutes);

// migrate();

export default app;