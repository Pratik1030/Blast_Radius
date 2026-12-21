
import {
    createJob,
    getRepoJobs,
    getJobById,
} from "../../services/job/jobService.js";

// POST: Create a job
export const createJobController = async (req, res, next) => {
    try {
        const job = await createJob({
        tenantId: req.user.tenantId,
        repoId: req.params.repoId,
        type: req.body.type,
        ref: req.body.ref,
        commitSha: req.body.commitSha,
});

        res.status(201).json({
            success: true,
            data: job,
            error: null,
        });
    } catch (error) {
        next(error);
    }
};

// GET: List repository jobs
export const getRepoJobsController = async (req, res, next) => {
    try {
        const result = await getRepoJobs({
            tenantId: req.user.tenantId,
            repoId: req.params.repoId,
            page: req.validated.query.page,
            limit: req.validated.query.limit,
        });

        res.status(200).json({
            success: true,
            data: result,
            error: null,
        });
    } catch (error) {
        next(error);
    }
};

// GET: Retrieve a specific job
export const getJobByIdController = async (req, res, next) => {
    try {
        const job = await getJobById({
            tenantId: req.user.tenantId,
            jobId: req.params.id,
        });

        res.status(200).json({
            success: true,
            data: job,
            error: null,
        });
    } catch (error) {
        next(error);
    }
};
