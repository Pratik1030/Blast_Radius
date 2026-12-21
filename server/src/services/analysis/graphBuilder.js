
const normalize = (value) =>
    String(value || "")
        .replace(/\\/g, "/")
        .replace(/^\.\//, "")
        .replace(/\/$/, "")
        .toLowerCase();

const resolveConsumer = (sourceFile, services) => {
    const file = normalize(sourceFile);

    const matches = services
        .filter((service) => {
            const root = normalize(service.rootPath);
            return (
                root &&
                root !== "." &&
                (file === root || file.startsWith(`${root}/`))
            );
        })
        .sort((a, b) =>
            normalize(b.rootPath).length - normalize(a.rootPath).length
        );

    if (matches.length) return matches[0].key;

    const firstDirectory = file.split("/")[0];

    return services.find(
        (service) => normalize(service.key) === firstDirectory
    )?.key || null;
};

const resolveProvider = (host, services) => {
    if (!host) return null;

    const hostname = host.split(":")[0].toLowerCase();

    return services.find((service) => {
        const key = normalize(service.key);
        return hostname === key || hostname === key.replace(/_/g, "-");
    })?.key || null;
};

const resolveDatabaseProvider = (technology, services) => {
    const aliases = {
        mongodb: ["mongodb", "mongo"],
        mongo: ["mongodb", "mongo"],
        postgresql: ["postgresql", "postgres", "pgsql"],
        postgres: ["postgresql", "postgres", "pgsql"],
        mysql: ["mysql"],
        redis: ["redis"],
    };

    const normalizedTechnology = normalize(technology)
        .replace(/[^a-z0-9]/g, "");

    if (!normalizedTechnology) return null;

    const identifiers = aliases[normalizedTechnology] || [
        normalizedTechnology,
    ];

    const matches = services.filter((service) => {
        if (service.type !== "database") return false;

        const serviceIdentifiers = [
            service.key,
            service.name,
        ].map((value) =>
            normalize(value).replace(/[^a-z0-9]/g, "")
        );

        return identifiers.some((identifier) =>
            serviceIdentifiers.includes(identifier)
        );
    });

    return matches.length === 1 ? matches[0].key : null;
};

export const buildDependencyGraph = (analysis) => {
    const services = analysis.services || [];
    const edges = [];
    const edgeKeys = new Set();
    const unresolvedDependencies = [];

    const addEdge = (consumer, provider, type, callSite = null) => {
        if (!consumer || !provider || consumer === provider) return;

        const key = `${consumer}:${provider}:${type}`;

        if (edgeKeys.has(key)) return;
        edgeKeys.add(key);

        edges.push({ consumer, provider, type, callSite });
    };

    // Docker Compose dependencies
    for (const dependency of analysis.serviceDependencies || []) {
        addEdge(dependency.consumer, dependency.provider, "unknown");
    }

    // HTTP dependencies
    for (const dependency of analysis.httpDependencies || []) {
        const consumer = resolveConsumer(dependency.sourceFile, services);
        const provider = resolveProvider(dependency.host, services);

        if (!consumer || !provider) {
            unresolvedDependencies.push({
                ...dependency,
                consumer,
                reason: !consumer
                    ? "Could not identify the calling service"
                    : "Could not match HTTP host to a Compose service",
            });
            continue;
        }

        addEdge(consumer, provider, "http", {
            sourceFile: dependency.sourceFile,
            lineNumber: dependency.lineNumber,
            method: dependency.method,
            path: dependency.url,
        });
    }

    // Database dependencies
    for (const dependency of analysis.databaseDependencies || []) {
        const consumer = resolveConsumer(dependency.sourceFile, services);

        const provider = resolveDatabaseProvider(
            dependency.technology,
            services
        );

        if (!consumer || !provider) {
            unresolvedDependencies.push({
                ...dependency,
                consumer,
                reason: !consumer
                    ? "Could not identify the calling service"
                    : "Could not match database dependency to a service",
            });
            continue;
        }

        addEdge(consumer, provider, "database", {
            sourceFile: dependency.sourceFile,
            lineNumber: dependency.lineNumber,
            connection: dependency.connection,
        });
    }

    return {
        nodes: services.map((service) => ({
            key: service.key,
            name: service.name,
            type: service.type,
            rootPath: service.rootPath,
            hasTests: service.hasTests ?? false,
        })),
        edges,
        unresolvedDependencies,
    };
};
