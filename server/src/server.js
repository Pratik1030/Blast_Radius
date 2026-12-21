
import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import connectDB from "./config/db.js";
import { startJobWorker } from "./workers/jobWorker.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        const stopWorker = startJobWorker();

        const server = app.listen(PORT, () => {
            console.log(`Blast Radius API running on port ${PORT}`);
        });

        server.on("error", (error) => {
            console.error("Server startup error:", error.message);
            process.exit(1);
        });

        let shuttingDown = false;

        const shutdown = async (signal) => {
            if (shuttingDown) return;
            shuttingDown = true;

            console.log(`${signal} received. Shutting down...`);

            server.close(async () => {
                try {
                    await stopWorker();
                    await mongoose.disconnect();
                    console.log("Graceful shutdown completed.");
                    process.exit(0);
                } catch (error) {
                    console.error("Shutdown failed:", error.message);
                    process.exit(1);
                }
            });
        };

        process.on("SIGINT", () => shutdown("SIGINT"));
        process.on("SIGTERM", () => shutdown("SIGTERM"));

    } catch (error) {
        console.error("Failed to start application:", error.message);
        process.exit(1);
    }
};

startServer();
