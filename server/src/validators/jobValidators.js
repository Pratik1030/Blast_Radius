
import { z } from "zod";

const objectIdSchema = z.string().regex(
    /^[0-9a-fA-F]{24}$/,
    "Invalid MongoDB ObjectId"
);

export const createJobSchema = z.object({
    type: z.enum(["ingestion", "analysis"]),
    ref: z.string().trim().min(1).max(255).optional(),
    commitSha: z.string()
        .regex(/^[a-f0-9]{7,64}$/i, "Invalid commit SHA")
        .optional(),
}).strict();

export const repoIdParamsSchema = z.object({
    repoId: objectIdSchema,
});

export const jobIdParamsSchema = z.object({
    id: objectIdSchema,
});

export const jobListQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
});
