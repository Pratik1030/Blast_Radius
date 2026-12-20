import jwt from "jsonwebtoken";

import User from "../models/user.js";
import Tenant from "../models/tenant.js";

const authenticate = async (req, res, next) => {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
        const error = new Error("Authentication required");
        error.statusCode = 401;
        return next(error);
    }

    const token = authorization.slice("Bearer ".length);

    if (!process.env.JWT_SECRET) {
        const error = new Error("Authentication is not configured");
        error.statusCode = 500;
        return next(error);
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(payload.sub);

        if (!user) {
            const error = new Error("Invalid or expired authentication");
            error.statusCode = 401;
            return next(error);
        }

        const tenant = await Tenant.findById(user.tenantId);

        if (!tenant || tenant.status !== "active") {
            const error = new Error("Organization account is unavailable");
            error.statusCode = 403;
            return next(error);
        }

        req.user = {
            id: user._id,
            tenantId: user.tenantId,
            role: user.role,
        };
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            error.statusCode = 401;
            error.message = "Authentication token has expired";
        } else if (error.name === "JsonWebTokenError") {
            error.statusCode = 401;
            error.message = "Invalid authentication token";
        } else if (!error.statusCode) {
            error.statusCode = 500;
        }
        return next(error);
    }
};

export default authenticate;
