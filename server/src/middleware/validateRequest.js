const validateRequest = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);

        if (!result.success) {
            const details = result.error.issues.map((issue) => ({
                field: issue.path.join(".") || "body",
                message: issue.message,
            }));

            return next({
                statusCode: 400,
                message: "Validation failed",
                details,
            });
        }

        req.body = result.data;
        next();
    };
};

export default validateRequest;