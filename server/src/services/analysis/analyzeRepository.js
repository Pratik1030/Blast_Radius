
import fs from "node:fs/promises";
import path from "node:path";

import { analyzeComposeFile } from "./composeAnalyzer.js";
import { analyzeExpressRoutes } from "./routeAnalyzer.js";
import { analyzeHttpDependencies } from "./dependencyAnalyzer.js";

const SUPPORTED_EXTENSIONS = new Set([
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".ts",
    ".tsx",
]);

const IGNORED_DIRECTORIES = new Set([
    "node_modules",
    ".git",
    "dist",
    "build",
    "coverage",
    "vendor",
]);

const collectSourceFiles = async (directory) => {
    const files = [];
    const entries = await fs.readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isSymbolicLink()) continue;

        if (entry.isDirectory()) {
            if (IGNORED_DIRECTORIES.has(entry.name)) continue;
            files.push(...await collectSourceFiles(fullPath));
            continue;
        }

        if (
            entry.isFile() &&
            SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
        ) {
            files.push(fullPath);
        }
    }

    return files;
};

export const analyzeRepository = async (sourceDir) => {
    const composeResult = await analyzeComposeFile(sourceDir);
    const sourceFiles = await collectSourceFiles(sourceDir);

    const endpoints = [];
    const httpDependencies = [];
    const analysisErrors = [];

    for (const filePath of sourceFiles) {
        const sourceFile = path.relative(sourceDir, filePath)
            .split(path.sep)
            .join("/");

        try {
            const source = await fs.readFile(filePath, "utf8");

            endpoints.push(
                ...analyzeExpressRoutes(source, sourceFile)
            );

            httpDependencies.push(
                ...analyzeHttpDependencies(source, sourceFile)
            );
        } catch (error) {
            analysisErrors.push({
                sourceFile,
                message: error.message,
            });
        }
    }

    return {
        services: composeResult.services,
        serviceDependencies: composeResult.dependencies,
        composeFile: composeResult.composeFile,
        endpoints,
        httpDependencies,
        scannedFiles: sourceFiles.length,
        analysisErrors,
    };
};

