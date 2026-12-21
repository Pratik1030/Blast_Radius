
import { Router } from "express";

import {
    createJobController,
    getRepoJobsController,
    getJobByIdController,
} from "../../controllers/job/jobController.js";

import authenticate from "../../middleware/authMiddleware.js";
import validateRequest from "../../middleware/validateRequest.js";

import {
    createJobSchema,
    repoIdParamsSchema,
    jobIdParamsSchema,
    jobListQuerySchema,
} from "../../validators/jobValidators.js";

const router = Router();

router.use(authenticate);

// Create a job for a repository
router.post(
    "/repos/:repoId/jobs",
    validateRequest(repoIdParamsSchema, "params"),
    validateRequest(createJobSchema),
    createJobController
);

// List jobs belonging to a repository
router.get(
    "/repos/:repoId/jobs",
    validateRequest(repoIdParamsSchema, "params"),
    validateRequest(jobListQuerySchema, "query"),
    getRepoJobsController
);

// Retrieve an individual job
router.get(
    "/jobs/:id",
    validateRequest(jobIdParamsSchema, "params"),
    getJobByIdController
);

export default router;
