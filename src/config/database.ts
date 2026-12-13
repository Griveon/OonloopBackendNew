import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI as string;

export async function connectDatabase() {
    try {
        console.log("MongoDB URI:", MONGO_URI);

        const maxPoolSize = Number(process.env.MONGO_MAX_POOL_SIZE || 50);
        const minPoolSize = Number(process.env.MONGO_MIN_POOL_SIZE || 10);
        const serverSelectionTimeoutMS = Number(
            process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 15000
        );

        const hasExplicitRetryWrites = /retryWrites=/i.test(MONGO_URI || "");
        const isSrvUri = (MONGO_URI || "").startsWith("mongodb+srv://");

        await mongoose.connect(MONGO_URI, {
            maxPoolSize,
            minPoolSize,
            serverSelectionTimeoutMS,
            socketTimeoutMS: 45000,
            ...(!hasExplicitRetryWrites
                ? {
                      retryWrites:
                          process.env.MONGO_RETRY_WRITES === "true" || isSrvUri,
                  }
                : {}),
        });

        console.log("MongoDB connected successfully");
    } catch (error) {
        console.log("URI:", MONGO_URI);
        console.error("MongoDB connection failed:", error);
        process.exit(1);
    }
}