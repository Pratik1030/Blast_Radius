
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";

import User from "../../models/user.js";
import Tenant from "../../models/tenant.js";

const generateSlug = (name) => {
    const baseSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    return `${baseSlug}-${crypto.randomBytes(4).toString("hex")}`;
};

const generateToken = (user) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign(
        {
            tenantId: user.tenantId.toString(),
            role: user.role,
        },
        process.env.JWT_SECRET,
        {
            subject: user._id.toString(),
            expiresIn: process.env.JWT_EXPIRES_IN || "1d",
        }
    );
};

export const registerUser = async ({
    name,
    email,
    password,
    organizationName,
}) => {
    const existingUser = await User.findOne({ email });

    if (existingUser) {
        const error = new Error("Email is already registered");
        error.statusCode = 409;
        throw error;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const session = await mongoose.startSession();

    let createdUser;

    try {
        await session.withTransaction(async () => {
            const [tenant] = await Tenant.create(
                [{
                    name: organizationName,
                    slug: generateSlug(organizationName),
                }],
                { session }
            );

            const [user] = await User.create(
                [{
                    name,
                    email,
                    passwordHash,
                    tenantId: tenant._id,
                    role: "owner",
                }],
                { session }
            );

            createdUser = user;
        });
    } catch (error) {
        if (error.code === 11000) {
            const conflict = new Error(
                "Email or organization identifier already exists"
            );
            conflict.statusCode = 409;
            throw conflict;
        }

        throw error;
    } finally {
        await session.endSession();
    }

    const token = generateToken(createdUser);

    return {
        user: {
            id: createdUser._id,
            name: createdUser.name,
            email: createdUser.email,
            role: createdUser.role,
            tenantId: createdUser.tenantId,
        },
        token,
    };
};

export const loginUser = async ({ email, password }) => {
    const user = await User.findOne({ email }).select("+passwordHash");

    if(!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const tenant = await Tenant.findById(user.tenantId);

    if(!tenant || tenant.status !== "active") {
        const error = new Error("Organization account is unavailable.");
        error.statusCode = 403;
        throw error;
    }

    const token = generateToken(user);

    return{
        user: {
            id:user._id,
            name:user.name,
            email:user.email,
            role:user.role,
            tenantId:user.tenantId,
        },
        token,
    };
};