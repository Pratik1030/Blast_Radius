
import fs from "node:fs/promises";
import path from "node:path";

import { analyzeComposeFile } from "./composeAnalyzer.js";
import { analyzeExpressRoutes } from "./routeAnalyzer.js";
import {
    analyzeHttpDependencies,
    analyzeDatabaseDependencies,
} from "./dependencyAnalyzer.js";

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

const isTestFile = (filePath) => {
    const fileName = path.basename(filePath);

    return (
        /\.(test|spec)\.(js|jsx|mjs|cjs|ts|tsx)$/i.test(fileName) ||
        filePath.split(path.sep).includes("__tests__")
    );
};

const collectSourceFiles = async (directory) => {
    const files = [];
    const entries = await fs.readdir(directory, {
        withFileTypes: true,
    });

    for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isSymbolicLink()) continue;

        if (entry.isDirectory()) {
            if (IGNORED_DIRECTORIES.has(entry.name)) continue;

            files.push(
                ...await collectSourceFiles(fullPath)
            );

            continue;
        }

        if (
            entry.isFile() &&
            SUPPORTED_EXTENSIONS.has(
                path.extname(entry.name).toLowerCase()
            )
        ) {
            files.push(fullPath);
        }
    }

    return files;
};

const normalize = (value) =>
    String(value || "")
        .replace(/\\/g, "/")
        .replace(/^\.\//, "")
        .replace(/\/$/, "")
        .toLowerCase();

const belongsToService = (filePath, service) => {
    const file = normalize(filePath);
    const root = normalize(service.rootPath);

    if (root && root !== ".") {
        return file === root || file.startsWith(`${root}/`);
    }

    return file.split("/")[0] === normalize(service.key);
};

export const analyzeRepository = async (sourceDir) => {
    const composeResult = await analyzeComposeFile(sourceDir);

    const allSourceFiles = await collectSourceFiles(sourceDir);

    const testFiles = allSourceFiles.filter(isTestFile);
    const sourceFiles = allSourceFiles.filter(
        (file) => !isTestFile(file)
    );

    const endpoints = [];
    const httpDependencies = [];
    const databaseDependencies = [];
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

            databaseDependencies.push(
                ...analyzeDatabaseDependencies(source, sourceFile)
            );
        } catch (error) {
            analysisErrors.push({
                sourceFile,
                message: error.message,
            });
        }
    }

    const services = composeResult.services.map((service) => ({
        ...service,
        hasTests: testFiles.some((filePath) => {
            const relativePath = path.relative(sourceDir, filePath)
                .split(path.sep)
                .join("/");

            return belongsToService(relativePath, service);
        }),
    }));

    return {
        services,
        serviceDependencies: composeResult.dependencies,
        composeFile: composeResult.composeFile,
        endpoints,
        httpDependencies,
        databaseDependencies,
        testFiles: testFiles.map((filePath) =>
            path.relative(sourceDir, filePath)
                .split(path.sep)
                .join("/")
        ),
        scannedFiles: allSourceFiles.length,
        analysisErrors,
    };
};
