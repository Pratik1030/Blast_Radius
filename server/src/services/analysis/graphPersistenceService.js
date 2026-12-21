
import Service from "../../models/service.js";
import Endpoint from "../../models/endpoint.js";
import Edge from "../../models/edge.js";

const normalize = (value) =>
    String(value || "")
        .replace(/\\/g, "/")
        .replace(/^\.\//, "")
        .replace(/\/$/, "")
        .toLowerCase();

const resolveEndpointService = (sourceFile, services) => {
    const file = normalize(sourceFile);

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

    if (matches.length) return matches[0];

    if (services.length === 1) return services[0];

    const firstDirectory = file.split("/")[0];

    return services.find(
        (service) => normalize(service.key) === firstDirectory
    ) || null;
};

export const persistDependencyGraph = async ({
    tenantId,
    repoId,
    graph,
    endpoints = [],
}) => {
    // Remove the previous analysis for this repository.
    await Promise.all([
        Edge.deleteMany({ tenantId, repoId }),
        Endpoint.deleteMany({ tenantId, repoId }),
        Service.deleteMany({ tenantId, repoId }),
    ]);

    // Save services.
    const savedServices = graph.nodes.length
        ? await Service.insertMany(
            graph.nodes.map((service) => ({
                tenantId,
                repoId,
                key: service.key,
                name: service.name,
                type: service.type,
                rootPath: service.rootPath,
                status: "active",
            }))
        )
        : [];

    const serviceMap = new Map(
        savedServices.map((service) => [
            service.key,
            service._id,
        ])
    );

    // Save discovered endpoints.
    const endpointDocuments = endpoints.map((endpoint) => {
        const service = resolveEndpointService(
            endpoint.sourceFile,
            graph.nodes
        );

        return {
            tenantId,
            repoId,
            ...(service && {
                serviceId: serviceMap.get(service.key),
            }),
            method: endpoint.method,
            path: endpoint.path,
            sourceFile: endpoint.sourceFile,
            lineNumber: endpoint.lineNumber,
            hasTests: endpoint.hasTests ?? false,
        };
    });

    const savedEndpoints = endpointDocuments.length
        ? await Endpoint.insertMany(endpointDocuments)
        : [];

    // Save dependency edges.
    const edgeDocuments = graph.edges
        .filter((edge) =>
            serviceMap.has(edge.consumer) &&
            serviceMap.has(edge.provider)
        )
        .map((edge) => ({
            tenantId,
            repoId,
            consumerServiceId: serviceMap.get(edge.consumer),
            providerServiceId: serviceMap.get(edge.provider),
            type: edge.type,
            ...(edge.callSite && {
                callSite: edge.callSite,
            }),
        }));

    const savedEdges = edgeDocuments.length
        ? await Edge.insertMany(edgeDocuments)
        : [];

    return {
        services: savedServices.length,
        endpoints: savedEndpoints.length,
        edges: savedEdges.length,
    };
};
