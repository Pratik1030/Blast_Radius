
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import * as tar from "tar";

const MAX_ARCHIVE_SIZE = 100 * 1024 * 1024; // 100 MB

export const downloadAndExtractRepo = async ({
    owner,
    name,
    ref = "main",
}) => {
    // Validate GitHub path components
    if (
        !/^[A-Za-z0-9_.-]+$/.test(owner) ||
        !/^[A-Za-z0-9_.-]+$/.test(name) ||
        typeof ref !== "string" ||
        !ref.trim() ||
        ref.length > 255
    ) {
        throw new Error("Invalid GitHub repository details");
    }

    const archiveUrl =
        `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/tar.gz/${encodeURIComponent(ref)}`;

    let response;

    try {
        response = await fetch(archiveUrl, {
          signal: AbortSignal.timeout(120000),
            redirect: "follow",
        });
    } catch (error) {
        const downloadError = new Error(
           error.name === "TimeoutError"
              ? "GitHub download timed out"
             : "Unable to connect to GitHub"
        );
        downloadError.statusCode = 502;
        throw downloadError;
    }

    if (!response.ok || !response.body) {
        const error = new Error("Failed to download GitHub repository");
        error.statusCode = response.status === 404 ? 404 : 502;
        throw error;
    }

    const contentLength = Number(response.headers.get("content-length"));

    if (contentLength > MAX_ARCHIVE_SIZE) {
        const error = new Error("Repository archive exceeds 100 MB limit");
        error.statusCode = 413;
        throw error;
    }

    const tempDir = await fs.promises.mkdtemp(
        path.join(os.tmpdir(), "blast-radius-")
    );

    const archivePath = path.join(tempDir, "repository.tar.gz");
    const extractDir = path.join(tempDir, "source");

    try {
        await fs.promises.mkdir(extractDir);

        let downloadedBytes = 0;

        const sizeLimiter = new Transform({
            transform(chunk, encoding, callback) {
                downloadedBytes += chunk.length;

                if (downloadedBytes > MAX_ARCHIVE_SIZE) {
                    callback(new Error("Repository archive exceeds 100 MB limit"));
                    return;
                }

                callback(null, chunk);
            },
        });

        await pipeline(
            Readable.fromWeb(response.body),
            sizeLimiter,
            fs.createWriteStream(archivePath)
        );

        // Extract without preserving archive paths.
        // Reject absolute paths and parent-directory traversal.
        await tar.x({
            file: archivePath,
            cwd: extractDir,
            strip: 1,
            strict: true,
            preservePaths: false,
            filter: (entryPath, entry) => {
                const normalized = entryPath.replace(/\\/g, "/");

                return (
                    !normalized.startsWith("/") &&
                    !normalized.split("/").includes("..") &&
                    !normalized.includes(":") &&
                    !["SymbolicLink", "Link"].includes(entry?.type)
                );
            },
        });

        await fs.promises.unlink(archivePath);

        return {
            tempDir,
            sourceDir: extractDir,
        };
    } catch (error) {
        await fs.promises.rm(tempDir, {
            recursive: true,
            force: true,
        });

        throw error;
    }
};

// Remove temporary repository files after processing
export const cleanupRepoFiles = async (tempDir) => {
    await fs.promises.rm(tempDir, {
        recursive: true,
        force: true,
    });
};
