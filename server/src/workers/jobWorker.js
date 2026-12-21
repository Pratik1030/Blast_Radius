import Job from "../models/job.js";
import Repo from "../models/repo.js";
import { analyzeRepository } from "../services/analysis/analyzeRepository.js";
import { buildDependencyGraph } from "../services/analysis/graphBuilder.js";
import { persistDependencyGraph } from "../services/analysis/graphPersistenceService.js";
import { analyzeServiceImpacts } from "../services/analysis/impactAnalysisService.js";

import {
    downloadAndExtractRepo,
    cleanupRepoFiles,
} from "../services/ingestion/githubArchiveService.js";

const POLL_INTERVAL = 3000;

// Process one queued ingestion job
const processNextJob = async () => {
    const job = await Job.findOneAndUpdate(
        {
            type: "ingestion",
            status: "queued",
        },
        {
            $set: {
                status: "running",
                startedAt: new Date(),
                progress: 10,
            },
            $inc: {
                attempt: 1,
            },
        },
        {
            returnDocument: "after",
            sort: { createdAt: 1 },
        }
    );

    if (!job) return false;

    let tempDir;

    try {
        const repo = await Repo.findOne({
            _id: job.repoId,
            tenantId: job.tenantId,
        });

        if (!repo) {
            throw new Error("Repository not found");
        }

        console.log(`Starting ingestion: ${repo.owner}/${repo.name}`);

        const result = await downloadAndExtractRepo({
            owner: repo.owner,
            name: repo.name,
            ref: job.ref || repo.defaultBranch,
        });

        tempDir = result.tempDir;

        // Stage 1: Repository downloaded.
        await Job.updateOne(
            { _id: job._id, tenantId: job.tenantId },
            { $set: { progress: 25 } }
        );

        // Stage 2: Analyze source code.
        const analysis = await analyzeRepository(result.sourceDir);

        await Job.updateOne(
            { _id: job._id, tenantId: job.tenantId },
            { $set: { progress: 50 } }
        );

        // Stage 3: Build dependency graph.
        const graph = buildDependencyGraph(analysis);
        const impactAnalysis = analyzeServiceImpacts(graph);

        await Job.updateOne(
            { _id: job._id, tenantId: job.tenantId },
            { $set: { progress: 70 } }
        );

        // Stage 4: Persist graph in MongoDB.
        const saved = await persistDependencyGraph({
            tenantId: job.tenantId,
            repoId: repo._id,
            graph: graph,
            endpoints: analysis.endpoints,
        });

        console.log("Analysis completed:", {
            repository: `${repo.owner}/${repo.name}`,
            scannedFiles: analysis.scannedFiles,
            ...saved,
            unresolvedDependencies: graph.unresolvedDependencies.length,
            analysisErrors: analysis.analysisErrors.length,
        });

        // Stage 5: Mark job complete.
        await Job.updateOne(
            { _id: job._id, tenantId: job.tenantId },
            {
                $set: {
                    progress: 100,
                    status: "completed",
                    completedAt: new Date(),
                    impactAnalysis,
                },
            }
        );

        console.log(`Ingestion completed: ${repo.name}`);
    } catch (error) {
        await Job.updateOne(
            { _id: job._id, tenantId: job.tenantId },
            {
                $set: {
                    status: "failed",
                    error: String(error.message || "Unknown ingestion error").slice(0, 2000),
                    completedAt: new Date(),
                },
            }
        );

        console.error(`Ingestion failed: ${error.message}`);
    } finally {
        if (tempDir) {
            try {
                await cleanupRepoFiles(tempDir);
            }catch (cleanupError) {
                console.error(
                    "Repository cleanup failed:",
                    cleanupError.message
                );
            }
        }
    }   
    return true;
};

// Start polling for queued jobs
export const startJobWorker = () => {
    let stopping = false;

    const poll = async () => {
        while (!stopping) {
            try {
                const processed = await processNextJob();

                if (!processed && !stopping) {
                    await new Promise((resolve) =>
                        setTimeout(resolve, POLL_INTERVAL)
                    );
                }
            } catch (error) {
                console.error("Job worker error:", error.message);

                if (!stopping) {
                    await new Promise((resolve) =>
                        setTimeout(resolve, POLL_INTERVAL)
                    );
                }
            }
        }
    };

    const workerPromise = poll();

    return async () => {
        stopping = true;
        await workerPromise;
    };
};
