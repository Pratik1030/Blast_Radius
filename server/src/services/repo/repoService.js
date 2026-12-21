import Repo from "../../models/repo.js";

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

export const createRepo = async (tenantId, data) => {
    try {
        const repo = await Repo.create({
            tenantId,
            provider: "github",
            owner: data.owner,
            name: data.name,
            cloneUrl: data.cloneUrl,
            defaultBranch: data.defaultBranch,
            visibility: data.visibility,
        });

        return repo;
    } catch (error) {
        if (error.code === 11000) {
            throw createHttpError(409, "Repository is already registered for this tenant");
        }
        throw error;
    }
};

export const listRepos = async (tenantId, { page, limit }) => {
    const filter = { tenantId };
    const [repos, total] = await Promise.all([
        Repo.find(filter)
            .sort({ updatedAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit),
        Repo.countDocuments(filter),
    ]);

    return {
        repos,
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
        },
    };
};

export const getRepo = async (tenantId, repoId) => {
    const repo = await Repo.findOne({ _id: repoId, tenantId });
    if (!repo) {
        throw createHttpError(404, "Repository not found");
    }
    return repo;
};
