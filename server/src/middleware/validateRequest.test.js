import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

import validateRequest from "./validateRequest.js";

test("valid request body is replaced with schema-parsed data", () => {
    const schema = z.object({
        email: z.string().trim().email().toLowerCase(),
        name: z.string().trim().min(3),
    });
    const req = {
        body: {
            email: "  USER@Example.COM  ",
            name: "  Alice  ",
            ignored: "removed",
        },
    };
    let nextCalls = 0;
    let nextArgument;

    validateRequest(schema)(req, {}, (error) => {
        nextCalls += 1;
        nextArgument = error;
    });

    assert.equal(nextCalls, 1);
    assert.equal(nextArgument, undefined);
    assert.deepEqual(req.body, {
        email: "user@example.com",
        name: "Alice",
    });
});

test("invalid request passes a 400 validation error with field details", () => {
    const schema = z.object({
        email: z.string().trim().email("Please provide a valid email address"),
        password: z.string().min(8, "Password must be at least 8 characters long"),
    });
    const req = {
        body: {
            email: "not-an-email",
            password: "short",
        },
    };
    let validationError;

    validateRequest(schema)(req, {}, (error) => {
        validationError = error;
    });

    assert.equal(validationError.statusCode, 400);
    assert.equal(validationError.message, "Validation failed");
    assert.deepEqual(validationError.details, [
        {
            field: "email",
            message: "Please provide a valid email address",
        },
        {
            field: "password",
            message: "Password must be at least 8 characters long",
        },
    ]);
});

test("missing and nested fields report their dot-separated paths", () => {
    const schema = z.object({
        profile: z.object({
            age: z.number().int().min(18, "Age must be at least 18"),
        }),
    });
    const req = {
        body: {
            profile: {},
        },
    };
    let validationError;

    validateRequest(schema)(req, {}, (error) => {
        validationError = error;
    });

    assert.equal(validationError.statusCode, 400);
    assert.deepEqual(validationError.details, [
        {
            field: "profile.age",
            message: "Invalid input: expected number, received undefined",
        },
    ]);
});
