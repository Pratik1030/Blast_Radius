import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import Tenant from "../../../src/models/tenant.js";
import User from "../../../src/models/user.js";
import { registerUser } from "../../../src/services/auth/authService.js";

const originalEnvironment = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
};

afterEach(() => {
    for (const [name, value] of Object.entries(originalEnvironment)) {
        if (value === undefined) {
            delete process.env[name];
        } else {
            process.env[name] = value;
        }
    }
});

const validRegistration = {
    name: "Alice Owner",
    email: "alice@example.com",
    password: "StrongPassword123",
    organizationName: "Acme Systems",
};

const createSession = ({ transactionError } = {}) => ({
    withTransaction: async (callback) => {
        if (transactionError) {
            throw transactionError;
        }
        await callback();
    },
    endSession: async () => {},
});

test("successful registration creates a tenant and owner user", async (t) => {
    process.env.JWT_SECRET = "unit-test-jwt-secret";
    process.env.JWT_EXPIRES_IN = "1h";

    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const session = createSession();

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(bcrypt, "hash", async (password, rounds) => {
        assert.equal(password, validRegistration.password);
        assert.equal(rounds, 12);
        return "$2b$12$mock-password-hash";
    });
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async ([tenant], options) => {
        assert.equal(tenant.name, validRegistration.organizationName);
        assert.match(tenant.slug, /^acme-systems-[a-f0-9]{8}$/);
        assert.equal(options.session, session);
        return [{ _id: tenantId, ...tenant }];
    });
    t.mock.method(User, "create", async ([user], options) => {
        assert.equal(options.session, session);
        assert.equal(user.name, validRegistration.name);
        assert.equal(user.email, validRegistration.email);
        assert.equal(user.passwordHash, "$2b$12$mock-password-hash");
        assert.equal(user.tenantId, tenantId);
        assert.equal(user.role, "owner");
        return [{
            _id: userId,
            name: user.name,
            email: user.email,
            tenantId,
            role: "owner",
        }];
    });
    t.mock.method(session, "endSession", async () => {});

    const result = await registerUser(validRegistration);

    assert.equal(result.user.id, userId);
    assert.equal(result.user.name, validRegistration.name);
    assert.equal(result.user.email, validRegistration.email);
    assert.equal(result.user.role, "owner");
    assert.equal(result.user.tenantId, tenantId);
    assert.equal(typeof result.token, "string");
});

test("password is hashed with bcrypt and plaintext is never stored", async (t) => {
    process.env.JWT_SECRET = "password-test-jwt-secret";
    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const session = createSession();

    t.mock.method(User, "findOne", async () => null);
    const hashMock = t.mock.method(
        bcrypt,
        "hash",
        async () => "$2b$12$deterministic-test-hash"
    );
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async () => [{
        _id: tenantId,
        name: validRegistration.organizationName,
    }]);
    t.mock.method(User, "create", async ([user]) => {
        assert.equal(user.passwordHash, "$2b$12$deterministic-test-hash");
        assert.notEqual(user.passwordHash, validRegistration.password);
        return [{
            _id: userId,
            name: user.name,
            email: user.email,
            tenantId,
            role: "owner",
        }];
    });
    t.mock.method(session, "endSession", async () => {});

    await registerUser(validRegistration);

    assert.equal(hashMock.mock.calls.length, 1);
    assert.equal(hashMock.mock.calls[0].arguments[0], validRegistration.password);
    assert.equal(hashMock.mock.calls[0].arguments[1], 12);
});

test("returned JWT contains subject, tenant ID and role and verifies", async (t) => {
    process.env.JWT_SECRET = "known-jwt-secret-for-tests";
    process.env.JWT_EXPIRES_IN = "2h";

    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const session = createSession();

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(bcrypt, "hash", async () => "$2b$12$mock-password-hash");
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async () => [{ _id: tenantId }]);
    t.mock.method(User, "create", async () => [{
        _id: userId,
        name: validRegistration.name,
        email: validRegistration.email,
        tenantId,
        role: "owner",
    }]);
    t.mock.method(session, "endSession", async () => {});

    const { token } = await registerUser(validRegistration);
    const payload = jwt.verify(token, "known-jwt-secret-for-tests");

    assert.equal(payload.sub, userId.toString());
    assert.equal(payload.tenantId, tenantId.toString());
    assert.equal(payload.role, "owner");
});

test("duplicate email returns HTTP 409", async (t) => {
    t.mock.method(User, "findOne", async () => ({
        _id: new mongoose.Types.ObjectId(),
        email: validRegistration.email,
    }));
    t.mock.method(mongoose, "startSession", async () => {
        assert.fail("session should not start for an existing email");
    });

    await assert.rejects(
        registerUser(validRegistration),
        (error) => {
            assert.equal(error.statusCode, 409);
            assert.equal(error.message, "Email is already registered");
            return true;
        }
    );
});

test("tenant creation failure ends the session and is propagated", async (t) => {
    const session = createSession();
    const failure = new Error("tenant creation failed");

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(bcrypt, "hash", async () => "$2b$12$mock-password-hash");
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async () => {
        throw failure;
    });
    let endCalls = 0;
    t.mock.method(session, "endSession", async () => {
        endCalls += 1;
    });

    await assert.rejects(registerUser(validRegistration), failure);
    assert.equal(endCalls, 1);
});

test("user creation failure rejects the mocked transaction and ends the session", async (t) => {
    const tenantId = new mongoose.Types.ObjectId();
    const failure = new Error("user creation failed");
    let rolledBack = false;
    let endCalls = 0;
    const session = {
        withTransaction: async (callback) => {
            try {
                await callback();
            } catch (error) {
                rolledBack = true;
                throw error;
            }
        },
        endSession: async () => {
            endCalls += 1;
        },
    };

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(bcrypt, "hash", async () => "$2b$12$mock-password-hash");
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async () => [{ _id: tenantId }]);
    t.mock.method(User, "create", async () => {
        throw failure;
    });

    await assert.rejects(registerUser(validRegistration), failure);
    assert.equal(rolledBack, true);
    assert.equal(endCalls, 1);
});

test("session is ended after successful registration", async (t) => {
    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const session = createSession();

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(bcrypt, "hash", async () => "$2b$12$mock-password-hash");
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async () => [{ _id: tenantId }]);
    t.mock.method(User, "create", async () => [{
        _id: userId,
        name: validRegistration.name,
        email: validRegistration.email,
        tenantId,
        role: "owner",
    }]);
    let endCalls = 0;
    t.mock.method(session, "endSession", async () => {
        endCalls += 1;
    });

    process.env.JWT_SECRET = "success-session-secret";
    await registerUser(validRegistration);
    assert.equal(endCalls, 1);
});

test("MongoDB duplicate-key error is converted to HTTP 409", async (t) => {
    const tenantId = new mongoose.Types.ObjectId();
    const session = createSession();
    const duplicateKeyError = Object.assign(
        new Error("duplicate key"),
        { code: 11000, keyPattern: { email: 1 } }
    );

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(bcrypt, "hash", async () => "$2b$12$mock-password-hash");
    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(Tenant, "create", async () => [{ _id: tenantId }]);
    t.mock.method(User, "create", async () => {
        throw duplicateKeyError;
    });
    let endCalls = 0;
    t.mock.method(session, "endSession", async () => {
        endCalls += 1;
    });

    await assert.rejects(
        registerUser(validRegistration),
        (error) => {
            assert.equal(error.statusCode, 409);
            assert.equal(
                error.message,
                "Email or organization identifier already exists"
            );
            return true;
        }
    );
    assert.equal(endCalls, 1);
});

test("successful login returns a user without passwordHash", async (t) => {
    process.env.JWT_SECRET = "login-success-secret";
    process.env.JWT_EXPIRES_IN = "1h";
    const tenantId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const user = {
        _id: userId,
        name: "Alice Owner",
        email: validRegistration.email,
        passwordHash: "$2b$12$stored-password-hash",
        tenantId,
        role: "owner",
    };

    t.mock.method(User, "findOne", () => ({
        select: async () => user,
    }));
    t.mock.method(bcrypt, "compare", async (password, hash) => {
        assert.equal(password, validRegistration.password);
        assert.equal(hash, user.passwordHash);
        return true;
    });
    t.mock.method(Tenant, "findById", async () => ({
        _id: tenantId,
        status: "active",
    }));

    const { loginUser } = await import("../../../src/services/auth/authService.js");
    const result = await loginUser({
        email: validRegistration.email,
        password: validRegistration.password,
    });
    const payload = jwt.verify(result.token, "login-success-secret");

    assert.equal(result.user.id, userId);
    assert.equal(result.user.tenantId, tenantId);
    assert.equal(result.user.role, "owner");
    assert.equal(payload.sub, userId.toString());
    assert.equal(payload.tenantId, tenantId.toString());
    assert.equal(payload.role, "owner");
    assert.equal("passwordHash" in result.user, false);
});

test("incorrect password returns HTTP 401", async (t) => {
    t.mock.method(User, "findOne", () => ({
        select: async () => ({
            _id: new mongoose.Types.ObjectId(),
            passwordHash: "$2b$12$stored-password-hash",
        }),
    }));
    t.mock.method(bcrypt, "compare", async () => false);

    const { loginUser } = await import("../../../src/services/auth/authService.js");
    await assert.rejects(
        loginUser({
            email: validRegistration.email,
            password: "wrong-password",
        }),
        (error) => {
            assert.equal(error.statusCode, 401);
            assert.equal(error.message, "Invalid email or password");
            return true;
        }
    );
});

test("non-existent user returns HTTP 401", async (t) => {
    t.mock.method(User, "findOne", () => ({
        select: async () => null,
    }));

    const { loginUser } = await import("../../../src/services/auth/authService.js");
    await assert.rejects(
        loginUser({
            email: "missing@example.com",
            password: validRegistration.password,
        }),
        (error) => {
            assert.equal(error.statusCode, 401);
            assert.equal(error.message, "Invalid email or password");
            return true;
        }
    );
});

test("suspended tenant login returns HTTP 403", async (t) => {
    process.env.JWT_SECRET = "suspended-login-secret";
    const tenantId = new mongoose.Types.ObjectId();

    t.mock.method(User, "findOne", () => ({
        select: async () => ({
            _id: new mongoose.Types.ObjectId(),
            name: "Alice Owner",
            email: validRegistration.email,
            passwordHash: "$2b$12$stored-password-hash",
            tenantId,
            role: "owner",
        }),
    }));
    t.mock.method(bcrypt, "compare", async () => true);
    t.mock.method(Tenant, "findById", async () => ({
        _id: tenantId,
        status: "suspended",
    }));

    const { loginUser } = await import("../../../src/services/auth/authService.js");
    await assert.rejects(
        loginUser({
            email: validRegistration.email,
            password: validRegistration.password,
        }),
        (error) => {
            assert.equal(error.statusCode, 403);
            return true;
        }
    );
});
