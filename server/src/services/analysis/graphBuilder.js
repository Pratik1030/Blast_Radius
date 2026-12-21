
const normalize = (value) =>
    String(value || "")
        .replace(/\\/g, "/")
        .replace(/^\.\//, "")
        .replace(/\/$/, "")
        .toLowerCase();

const resolveConsumer = (sourceFile, services) => {
    const file = normalize(sourceFile);

    // Prefer the most specific service root directory.
    const matches = services
        .filter((service) => {
            const root = normalize(service.rootPath);

            return root &&
                root !== "." &&
                (file === root || file.startsWith(`${root}/`));
        })
        .sort((a, b) =>
            normalize(b.rootPath).length - normalize(a.rootPath).length
        );

    if (matches.length) return matches[0].key;

    // A single-service repository has an unambiguous owner.
    if (services.length === 1) return services[0].key;

    // Otherwise, try matching the first directory to a service name.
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

        return hostname === key ||
            hostname === key.replace(/_/g, "-");
    })?.key || null;
};

export const buildDependencyGraph = (analysis) => {
    const services = analysis.services || [];
    const edges = [];
    const edgeKeys = new Set();
    const unresolvedDependencies = [];

    const addEdge = (consumer, provider, type, callSite = null) => {
        if (!consumer || !provider || consumer === provider) return;

        const key = `${consumer}:${provider}`;

        if (edgeKeys.has(key)) return;

        edgeKeys.add(key);

        edges.push({
            consumer,
            provider,
            type,
            callSite,
        });
    };

    // Docker Compose dependencies.
    for (const dependency of analysis.serviceDependencies || []) {
        addEdge(
            dependency.consumer,
            dependency.provider,
            "unknown"
        );
    }

    // HTTP dependencies discovered in source code.
    for (const dependency of analysis.httpDependencies || []) {
        const consumer = resolveConsumer(
            dependency.sourceFile,
            services
        );

        const provider = resolveProvider(
            dependency.host,
            services
        );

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

        addEdge(
            consumer,
            provider,
            "http",
            {
                sourceFile: dependency.sourceFile,
                lineNumber: dependency.lineNumber,
                method: dependency.method,
                path: dependency.url,
            }
        );
    }

    return {
        nodes: services.map((service) => ({
            key: service.key,
            name: service.name,
            type: service.type,
            rootPath: service.rootPath,
        })),
        edges,
        unresolvedDependencies,
    };
};
