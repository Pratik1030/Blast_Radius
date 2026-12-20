import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import mongoose from "mongoose";

import Tenant from "../../src/models/tenant.js";
import User from "../../src/models/user.js";
import { registerUser, loginUser } from "../../src/services/auth/authService.js";

const originalJwtSecret = process.env.JWT_SECRET;
const originalExpiresIn = process.env.JWT_EXPIRES_IN;

afterEach(() => {
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalExpiresIn === undefined) {
        delete process.env.JWT_EXPIRES_IN;
    } else {
        process.env.JWT_EXPIRES_IN = originalExpiresIn;
    }
});

test("registration and login work against configured MongoDB", async (t) => {
    if (!process.env.MONGODB_URI) {
        t.skip("MONGODB_URI is not configured");
        return;
    }

    process.env.JWT_SECRET = "mongo-integration-secret";
    process.env.JWT_EXPIRES_IN = "1h";

    await mongoose.connect(process.env.MONGODB_URI);
    t.after(async () => {
        await mongoose.disconnect();
    });

    const suffix = Date.now();
    const email = `phase1-${suffix}@example.test`;
    const organizationName = `Phase1 Audit ${suffix}`;
    let tenantId;
    let userId;

    try {
        const registered = await registerUser({
            name: "Phase One User",
            email,
            password: "Phase1-Test-Password",
            organizationName,
        });
        tenantId = registered.user.tenantId;
        userId = registered.user.id;

        const loggedIn = await loginUser({
            email,
            password: "Phase1-Test-Password",
        });

        assert.equal(registered.user.role, "owner");
        assert.equal(loggedIn.user.role, "owner");
        assert.equal(loggedIn.user.tenantId.toString(), tenantId.toString());
        assert.equal("passwordHash" in registered.user, false);
        assert.equal("passwordHash" in loggedIn.user, false);
        assert.equal(typeof registered.token, "string");
        assert.equal(typeof loggedIn.token, "string");
    } finally {
        if (userId) {
            await User.deleteOne({ _id: userId });
        }
        if (tenantId) {
            await Tenant.deleteOne({ _id: tenantId });
        }
    }
});
