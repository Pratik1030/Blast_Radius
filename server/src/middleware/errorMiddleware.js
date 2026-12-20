
const errorMiddleware = (err, req, res, next) => {
    // If response has already started, let Express handle it.
    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || err.status || 500;

    // Log the actual error for debugging.
    console.error(err.stack || err.message);

    // Avoid exposing internal server details to clients.
    let message = "Internal server error";

    if (statusCode < 500) {
        message =
            err.type === "entity.parse.failed"
                ? "Invalid JSON request body"
                : err.message || "Request failed";
    }

    res.status(statusCode).json({
        success: false,
        data: null,
        error: {
            message,
            details: err.details || null,
        },
    });
};

export default errorMiddleware;
