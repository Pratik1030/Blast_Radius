import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

import User from "../../src/models/user.js";
import Tenant from "../../src/models/tenant.js";
import authenticate from "../../src/middleware/authMiddleware.js";
import app from "../../src/app.js";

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

const runMiddleware = (authorization) => {
    const req = {
        headers: authorization ? { authorization } : {},
    };
    const res = {};

    return new Promise((resolve) => {
        authenticate(req, res, (error) => resolve({ req, error }));
    });
};

test("missing JWT is rejected", async () => {
    process.env.JWT_SECRET = "missing-token-secret";

    const { error } = await runMiddleware();

    assert.equal(error.statusCode, 401);
    assert.equal(error.message, "Authentication required");
});

test("invalid JWT is rejected", async () => {
    process.env.JWT_SECRET = "invalid-token-secret";

    const { error } = await runMiddleware("Bearer not-a-valid-jwt");

    assert.equal(error.statusCode, 401);
    assert.equal(error.message, "Invalid authentication token");
});

test("expired JWT is rejected", async () => {
    process.env.JWT_SECRET = "expired-token-secret";
    const token = jwt.sign(
        { tenantId: new mongoose.Types.ObjectId().toString(), role: "owner" },
        process.env.JWT_SECRET,
        { subject: new mongoose.Types.ObjectId().toString(), expiresIn: -1 }
    );

    const { error } = await runMiddleware(`Bearer ${token}`);

    assert.equal(error.statusCode, 401);
    assert.equal(error.message, "Authentication token has expired");
});

test("active tenant provides access to the protected route", async (t) => {
    process.env.JWT_SECRET = "protected-route-secret";
    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const token = jwt.sign(
        { tenantId: new mongoose.Types.ObjectId().toString(), role: "member" },
        process.env.JWT_SECRET,
        { subject: userId.toString(), expiresIn: "1h" }
    );

    t.mock.method(User, "findById", async (id) => {
        assert.equal(id, userId.toString());
        return {
            _id: userId,
            tenantId,
            role: "owner",
        };
    });
    t.mock.method(Tenant, "findById", async (id) => {
        assert.equal(id, tenantId);
        return { _id: tenantId, status: "active" };
    });

    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));

    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/auth/me`, {
        headers: { authorization: `Bearer ${token}` },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.id, userId.toString());
    assert.equal(body.data.tenantId, tenantId.toString());
    assert.equal(body.data.role, "owner");
});

test("suspended tenant cannot access the protected route", async (t) => {
    process.env.JWT_SECRET = "suspended-route-secret";
    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const token = jwt.sign(
        { tenantId: tenantId.toString(), role: "owner" },
        process.env.JWT_SECRET,
        { subject: userId.toString(), expiresIn: "1h" }
    );

    t.mock.method(User, "findById", async () => ({
        _id: userId,
        tenantId,
        role: "owner",
    }));
    t.mock.method(Tenant, "findById", async () => ({
        _id: tenantId,
        status: "suspended",
    }));

    const { error } = await runMiddleware(`Bearer ${token}`);

    assert.equal(error.statusCode, 403);
});

test("tenant and role come from MongoDB, not JWT or client input", async (t) => {
    process.env.JWT_SECRET = "tenant-source-secret";
    const jwtTenantId = new mongoose.Types.ObjectId();
    const databaseTenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const token = jwt.sign(
        { tenantId: jwtTenantId.toString(), role: "member" },
        process.env.JWT_SECRET,
        { subject: userId.toString(), expiresIn: "1h" }
    );

    t.mock.method(User, "findById", async () => ({
        _id: userId,
        tenantId: databaseTenantId,
        role: "owner",
    }));
    t.mock.method(Tenant, "findById", async (id) => {
        assert.equal(id, databaseTenantId);
        return { _id: databaseTenantId, status: "active" };
    });

    const req = {
        headers: {
            authorization: `Bearer ${token}`,
            "x-tenant-id": jwtTenantId.toString(),
        },
        body: { tenantId: jwtTenantId.toString() },
    };

    await new Promise((resolve) => {
        authenticate(req, {}, (error) => {
            assert.equal(error, undefined);
            resolve();
        });
    });

    assert.equal(req.user.tenantId, databaseTenantId);
    assert.equal(req.user.role, "owner");
});
