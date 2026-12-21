import {
    createRepo as createRepoService,
    getRepo as getRepoService,
    listRepos as listReposService,
} from "../../services/repo/repoService.js";

export const createRepo = async (req, res) => {
    const repo = await createRepoService(req.user.tenantId, req.body);
    res.status(201).json({
        success: true,
        data: repo,
        error: null,
    });
};

export const listRepos = async (req, res) => {
    const result = await listReposService(
        req.user.tenantId,
        req.validated.query
    );
    res.status(200).json({
        success: true,
        data: result,
        error: null,
    });
};

export const getRepo = async (req, res) => {
    const repo = await getRepoService(
        req.user.tenantId,
        req.validated.params.id
    );
    res.status(200).json({
        success: true,
        data: repo,
        error: null,
    });
};
