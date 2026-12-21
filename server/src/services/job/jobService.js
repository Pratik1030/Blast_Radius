
import Job from "../../models/job.js";
import Repo from "../../models/repo.js";

// Create a new scan job
export const createJob = async ({
    tenantId,
    repoId,
    type,
    ref,
    commitSha,
}) => {
    // Verify repository ownership
    const repo = await Repo.findOne({
        _id: repoId,
        tenantId,
    });

    if (!repo) {
        const error = new Error("Repository not found");
        error.statusCode = 404;
        throw error;
    }

    // Create job with initial queued status
    const job = await Job.create({
        tenantId,
        repoId,
        type,
        ref,
        commitSha,
        status: "queued",
    });

    return job;
};

// Get paginated jobs belonging to a repository
export const getRepoJobs = async ({
    tenantId,
    repoId,
    page = 1,
    limit = 10,
}) => {
    // Verify repository ownership
    const repo = await Repo.findOne({
        _id: repoId,
        tenantId,
    });

    if (!repo) {
        const error = new Error("Repository not found");
        error.statusCode = 404;
        throw error;
    }

    const skip = (page - 1) * limit;

    const [jobs, total] = await Promise.all([
        Job.find({ tenantId, repoId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),

        Job.countDocuments({ tenantId, repoId }),
    ]);

    return {
        jobs,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

// Get an individual job by ID
export const getJobById = async ({
    tenantId,
    jobId,
}) => {
    const job = await Job.findOne({
        _id: jobId,
        tenantId,
    });

    if (!job) {
        const error = new Error("Job not found");
        error.statusCode = 404;
        throw error;
    }

    return job;
};
