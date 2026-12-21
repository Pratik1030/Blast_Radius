import express from "express";
import helmet from "helmet";
import cors from "cors";
import errorMiddleware from "./middleware/errorMiddleware.js";
import authRoutes from "./routes/auth/authRoutes.js";
import repoRoutes from "./routes/repo/repoRoutes.js";
import jobRoutes from "./routes/job/jobRoutes.js";

const app = express();

// 1. Security headers
app.use(helmet());
// 2. Allow requests from our React frontend
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// 3. Parse incoming JSON request bodies
app.use(express.json({ limit: "1mb" }));

// 4. Health-check endpoint
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: "ok",
      service: "blast-radius-api",
    },
    error: null,
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/repos", repoRoutes);
app.use("/api/v1", jobRoutes);

// 5. Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    data: null,
    error: {
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
});
app.use(errorMiddleware);


export default app;
