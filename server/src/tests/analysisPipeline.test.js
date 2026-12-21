
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { analyzeRepository } from "../services/analysis/analyzeRepository.js";
import { analyzeExpressRoutes } from "../services/analysis/routeAnalyzer.js";
import {
    analyzeHttpDependencies,
    analyzeDatabaseDependencies,
} from "../services/analysis/dependencyAnalyzer.js";
import { buildDependencyGraph } from "../services/analysis/graphBuilder.js";
import { analyzeImpact } from "../services/analysis/impactAnalyzer.js";
import { calculateRiskScore } from "../services/analysis/riskScorer.js";
import { analyzeServiceImpacts } from "../services/analysis/impactAnalysisService.js";

test("Phase 3: complete repository analysis and impact pipeline", async (t) => {
    const tempDir = await fs.mkdtemp(
        path.join(os.tmpdir(), "blast-radius-test-")
    );

    try {
        // 1. Create a sample repository.
        await fs.mkdir(path.join(tempDir, "server/src"), { recursive: true });
        await fs.mkdir(path.join(tempDir, "server/src/__tests__"), { recursive: true });
        await fs.mkdir(path.join(tempDir, "frontend/src"), { recursive: true });
        await fs.mkdir(path.join(tempDir, "frontend/src/__tests__"), { recursive: true });

        await fs.writeFile(
            path.join(tempDir, "compose.yaml"),
            `
services:
  mongodb:
    image: mongo:7.0
  frontend:
    build:
      context: ./frontend
`
        );

        await fs.writeFile(
            path.join(tempDir, "server/package.json"),
            '{"name":"test-server"}'
        );

        const serverSource = `
import express from "express";
import mongoose from "mongoose";

const app = express();

mongoose.connect("mongodb://localhost:27017/test");

app.get("/api/users", (req, res) => {
    res.json([]);
});
`;

        await fs.writeFile(
            path.join(tempDir, "server/src/server.js"),
            serverSource
        );

        const frontendSource = `
import axios from "axios";

axios.post("http://application:5000/api/users", {
    name: "Test"
});
`;

        await fs.writeFile(
            path.join(tempDir, "frontend/src/api.js"),
            frontendSource
        );

        await fs.writeFile(
            path.join(tempDir, "server/src/__tests__/server.test.js"),
            "test('server test', () => {});"
        );

        await fs.writeFile(
            path.join(tempDir, "frontend/src/__tests__/api.test.js"),
            "test('frontend test', () => {});"
        );

        // 2. Test individual analyzers.
        const routes = analyzeExpressRoutes(
            serverSource,
            "server/src/server.js"
        );

        assert.equal(routes.length, 1);
        assert.equal(routes[0].method, "GET");
        assert.equal(routes[0].path, "/api/users");

        const httpDependencies = analyzeHttpDependencies(
            frontendSource,
            "frontend/src/api.js"
        );

        assert.equal(httpDependencies.length, 1);
        assert.equal(httpDependencies[0].host, "application:5000");
        assert.equal(httpDependencies[0].method, "POST");

        const databaseDependencies = analyzeDatabaseDependencies(
            serverSource,
            "server/src/server.js"
        );

        assert.equal(databaseDependencies.length, 1);
        assert.equal(databaseDependencies[0].technology, "mongodb");

        // 3. Analyze complete repository.
        const analysis = await analyzeRepository(tempDir);

        assert.equal(analysis.analysisErrors.length, 0);
        assert.equal(analysis.endpoints.length, 1);
        assert.equal(analysis.httpDependencies.length, 1);
        assert.equal(analysis.databaseDependencies.length, 1);
        assert.equal(analysis.testFiles.length, 2);

        const application = analysis.services.find(
            (service) => service.key === "application"
        );

        const frontend = analysis.services.find(
            (service) => service.key === "frontend"
        );

        assert.ok(application);
        assert.ok(frontend);
        assert.equal(application.hasTests, true);
        assert.equal(frontend.hasTests, true);

        // 4. Build dependency graph.
        const graph = buildDependencyGraph(analysis);

        assert.equal(graph.nodes.length, 3);
        assert.equal(graph.edges.length, 2);
        assert.equal(graph.unresolvedDependencies.length, 0);

        assert.ok(graph.edges.some(
            (edge) =>
                edge.consumer === "application" &&
                edge.provider === "mongodb" &&
                edge.type === "database"
        ));

        assert.ok(graph.edges.some(
            (edge) =>
                edge.consumer === "frontend" &&
                edge.provider === "application" &&
                edge.type === "http"
        ));

        // 5. Verify test flags survive graph construction.
        assert.equal(
            graph.nodes.find((node) => node.key === "application").hasTests,
            true
        );

        assert.equal(
            graph.nodes.find((node) => node.key === "frontend").hasTests,
            true
        );

        // 6. Test reverse BFS and impact paths.
        const impact = analyzeImpact({
            changedService: "mongodb",
            edges: graph.edges,
        });

        assert.equal(impact.totalImpacted, 2);
        assert.equal(impact.impactedServices[0].service, "application");
        assert.equal(impact.impactedServices[0].depth, 1);
        assert.equal(impact.impactedServices[1].service, "frontend");
        assert.equal(impact.impactedServices[1].depth, 2);

        // 7. Test cycle protection.
        const cyclicImpact = analyzeImpact({
            changedService: "mongodb",
            edges: [
                ...graph.edges,
                { consumer: "mongodb", provider: "frontend" },
            ],
        });

        assert.equal(cyclicImpact.totalImpacted, 2);

        // 8. Test risk scoring.
        const low = calculateRiskScore({
            fanIn: 0,
            depth: 0,
            hasTests: true,
        });

        const medium = calculateRiskScore({
            fanIn: 4,
            depth: 1,
            hasTests: false,
        });

        const critical = calculateRiskScore({
            fanIn: 5,
            depth: 5,
            isCritical: true,
            hasTests: false,
        });

        assert.equal(low.riskLevel, "low");
        assert.equal(medium.riskLevel, "medium");
        assert.equal(critical.score, 100);
        assert.equal(critical.riskLevel, "critical");

        // 9. Test combined impact and risk orchestration.
        const reports = analyzeServiceImpacts(graph);

        const databaseReport = reports.find(
            (report) => report.changedService === "mongodb"
        );

        assert.ok(databaseReport);
        assert.equal(databaseReport.totalImpacted, 2);

        assert.equal(
            databaseReport.impactedServices[0].risk.factors.hasTests,
            true
        );

        assert.equal(
            databaseReport.impactedServices[1].risk.factors.hasTests,
            true
        );

        // 10. Test invalid impact input.
        assert.throws(
            () => analyzeImpact({ changedService: "" }),
            /Changed service is required/
        );

        console.log("\nPHASE 3 MASTER TEST PASSED");
        console.log({
            services: graph.nodes.length,
            endpoints: analysis.endpoints.length,
            edges: graph.edges.length,
            impactedServices: impact.totalImpacted,
            testFiles: analysis.testFiles.length,
        });

    } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
    }
});
