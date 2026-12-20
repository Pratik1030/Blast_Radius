import {z} from "zod";

export const registerSchema = z.object({
    name: z.string().trim().min(3, "Name must be at least 3 characters long").max(100, "Name must be less than 100 characters long"),
    email: z.string().trim().email("Please provide a valid email address").max(254, "Email must be less than 254 characters long").toLowerCase(),
    password: z.string().min(8, "Password must be at least 8 characters long").max(15, "Password must be less than 15 characters long"),
    organizationName: z.string().trim().min(3, "Organization name must be at least 3 characters long").max(100, "Organization name must be less than 100 characters long"),
});

export const loginSchema = z.object({
    email: z.string().trim().email("Please provide a valid email address").toLowerCase(),
    password: z.string().min(8, "Password must be at least 8 characters long").max(15, "Password must be less than 15 characters long"),
});