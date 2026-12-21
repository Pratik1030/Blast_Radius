import mongoose from "mongoose";

const isGithubHttpsCloneUrl = (value) => {
    let url;
    try {
        url = new URL(value);
    } catch {
        return false;
    }

    const rawPath = value.match(/^https:\/\/github\.com(\/[^?#]*)$/i)?.[1];
    if (
        url.protocol !== "https:" ||
        url.hostname !== "github.com" ||
        url.username ||
        url.password ||
        url.port ||
        url.search ||
        url.hash ||
        !rawPath ||
        url.pathname !== rawPath
    ) {
        return false;
    }

    const [, owner, repository] =
        rawPath.match(/^\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]{1,100})(?:\.git)?\/?$/) || [];

    return Boolean(owner && repository && repository !== "." && repository !== "..");
};

const repoSchema = new mongoose.Schema(
    {
        tenantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Tenant",
            required: true,
        },
        provider: {
            type: String,
            enum: ["github"],
            default: "github",
            required: true,
        },
        owner: {
            type: String,
            required: [true, "Repository owner is required"],
            trim: true,
            minlength: 1,
            maxlength: 100,
        },
        name: {
            type: String,
            required: [true, "Repository name is required"],
            trim: true,
            minlength: 1,
            maxlength: 100,
        },
        cloneUrl: {
            type: String,
            required: [true, "Repository clone URL is required"],
            trim: true,
            maxlength: 2048,
            validate: {
                validator: isGithubHttpsCloneUrl,
                message: "Repository clone URL must be a valid GitHub HTTPS clone URL",
            },
        },
        defaultBranch: {
            type: String,
            trim: true,
            maxlength: 255,
            default: "main",
        },
        visibility: {
            type: String,
            enum: ["public", "private", "internal"],
            default: "private",
        },
        status: {
            type: String,
            enum: ["active", "archived"],
            default: "active",
        },
    },
    { timestamps: true }
);

repoSchema.index(
    { tenantId: 1, provider: 1, owner: 1, name: 1 },
    { unique: true }
);
repoSchema.index({ tenantId: 1, status: 1, updatedAt: -1 });

const Repo = mongoose.model("Repo", repoSchema);
export default Repo;
