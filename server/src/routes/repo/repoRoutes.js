import { Router } from "express";

import {
    createRepo,
    getRepo,
    listRepos,
} from "../../controllers/repo/repoController.js";
import authenticate from "../../middleware/authMiddleware.js";
import validateRequest from "../../middleware/validateRequest.js";
import {
    createRepoSchema,
    listReposQuerySchema,
    repoParamsSchema,
} from "../../validators/repoValidators.js";

const router = Router();

router.use(authenticate);
router.post("/", validateRequest(createRepoSchema), createRepo);
router.get("/", validateRequest(listReposQuerySchema, "query"), listRepos);
router.get("/:id", validateRequest(repoParamsSchema, "params"), getRepo);

export default router;
