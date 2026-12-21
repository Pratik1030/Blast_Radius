
import fs from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";

const COMPOSE_FILES = [
    "compose.yaml",
    "compose.yml",
    "docker-compose.yaml",
    "docker-compose.yml",
];

const getServiceType = (service = {}) => {
    const details = [
        service.image,
        service.build?.context,
        service.container_name,
    ].filter(Boolean).join(" ").toLowerCase();

    if (/frontend|client|web|nginx/.test(details)) return "frontend";
    if (/worker|queue|consumer/.test(details)) return "worker";
    if (/api|backend|server/.test(details)) return "backend";
    if (/mongo|postgres|mysql|redis/.test(details)) return "database";

    return "unknown";
};

const discoverLocalApplication = async (sourceDir, services) => {
    const packagePath = path.join(sourceDir, "server", "package.json");
    const entryPath = path.join(sourceDir, "server", "src", "server.js");

    try {
        await Promise.all([
            fs.access(packagePath),
            fs.access(entryPath),
        ]);
    } catch {
        return services;
    }

    // Avoid duplicating an application already represented by Compose.
    const alreadyRepresented = services.some((service) => {
        const root = String(service.rootPath || "")
            .replace(/\\/g, "/")
            .replace(/^\.\//, "")
            .replace(/\/$/, "");

        return service.type === "backend" &&
            (root === "server" || root === ".");
    });

    if (alreadyRepresented) return services;

    return [
        ...services,
        {
            key: "application",
            name: "application",
            type: "backend",
            rootPath: "server",
        },
    ];
};

export const analyzeComposeFile = async (sourceDir) => {
    let composePath;

    for (const filename of COMPOSE_FILES) {
        const candidate = path.join(sourceDir, filename);

        try {
            await fs.access(candidate);
            composePath = candidate;
            break;
        } catch {
            // Try the next supported filename.
        }
    }

    let services = [];
    const dependencies = [];

    if (composePath) {
        const content = await fs.readFile(composePath, "utf8");
        const compose = YAML.parse(content);

        if (
            !compose ||
            typeof compose !== "object" ||
            !compose.services ||
            typeof compose.services !== "object" ||
            Array.isArray(compose.services)
        ) {
            throw new Error("Invalid Docker Compose services definition");
        }

        for (const [serviceName, config] of Object.entries(compose.services)) {
            if (!config || typeof config !== "object" || Array.isArray(config)) {
                continue;
            }

            services.push({
                key: serviceName,
                name: serviceName,
                type: getServiceType(config),
                rootPath: typeof config.build === "string"
                    ? config.build
                    : config.build?.context || undefined,
            });

            const dependsOn = config.depends_on || [];

            const dependencyNames = Array.isArray(dependsOn)
                ? dependsOn
                : Object.keys(dependsOn);

            for (const dependencyName of dependencyNames) {
                if (typeof dependencyName !== "string") continue;
                if (!compose.services[dependencyName]) continue;

                dependencies.push({
                    consumer: serviceName,
                    provider: dependencyName,
                });
            }
        }
    }

    services = await discoverLocalApplication(sourceDir, services);

    return {
        services,
        dependencies,
        composeFile: composePath ? path.basename(composePath) : null,
    };
};
