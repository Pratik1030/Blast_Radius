
export const analyzeImpact = ({
    changedService,
    edges = [],
}) => {
    if (!changedService) {
        throw new Error("Changed service is required");
    }

    // Reverse adjacency:
    // provider -> services that depend on it.
    const reverseGraph = new Map();

    for (const edge of edges) {
        if (!edge.consumer || !edge.provider) continue;

        if (!reverseGraph.has(edge.provider)) {
            reverseGraph.set(edge.provider, []);
        }

        reverseGraph.get(edge.provider).push(edge.consumer);
    }

    // BFS initialization.
    const queue = [{
        service: changedService,
        depth: 0,
        path: [changedService],
    }];

    const visited = new Set([changedService]);
    const impactedServices = [];

    let head = 0;

    while (head < queue.length) {
        const current = queue[head++];

        const consumers = reverseGraph.get(current.service) || [];

        for (const consumer of consumers) {
            // Prevent cycles and duplicate traversal.
            if (visited.has(consumer)) continue;

            visited.add(consumer);

            const impact = {
                service: consumer,
                depth: current.depth + 1,
                path: [...current.path, consumer],
            };

            impactedServices.push(impact);
            queue.push(impact);
        }
    }

    return {
        changedService,
        totalImpacted: impactedServices.length,
        impactedServices,
    };
};
