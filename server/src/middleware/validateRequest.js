const validateRequest = (schema, target = "body") => {
    return (req, res, next) => {
        const result = schema.safeParse(req[target]);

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

        if (target === "body") {
            req.body = result.data;
        } else {
            req.validated ??= {};
            req.validated[target] = result.data;
        }
        next();
    };
};

export default validateRequest;