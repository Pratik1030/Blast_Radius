import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid repository ID");

export const createRepoSchema = z.object({
    owner: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(100),
    cloneUrl: z.string().trim().max(2048).regex(
        /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]{1,100})(?:\.git)?\/?$/i,
        "Must be a GitHub HTTPS repository URL"
    ),
    defaultBranch: z.string().trim().min(1).max(255).optional(),
    visibility: z.enum(["public", "private", "internal"]).optional(),
}).strict().superRefine((repo, context) => {
    const [, urlOwner, urlName] = repo.cloneUrl.match(
        /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/i
    ) || [];

    if (
        urlOwner?.toLowerCase() !== repo.owner.toLowerCase() ||
        urlName?.toLowerCase() !== repo.name.toLowerCase()
    ) {
        context.addIssue({
            code: "custom",
            path: ["cloneUrl"],
            message: "Repository owner and name must match the clone URL",
        });
    }
});

export const listReposQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export const repoParamsSchema = z.object({
    id: objectIdSchema,
}).strict();
