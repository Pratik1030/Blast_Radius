import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 5000;

const startServer = async () =>     {
    try {
        // Connect to mongo db before starting API
        await connectDB();

        const server = app.listen(PORT, () => {
            console.log(`Blast Radius API running on port ${PORT}`);
        });

        // Handle unexpected server errors
        server.on("error", (error) => {
            console.error("Server startup error:", error.message);
            process.exit(1);
        });

    } catch (error) {
        console.error("Failed to start application:", error.message);
        process.exit(1);
    }
};



startServer();