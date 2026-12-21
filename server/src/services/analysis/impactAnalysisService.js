
import { analyzeImpact } from "./impactAnalyzer.js";
import { calculateRiskScore } from "./riskScorer.js";

export const analyzeServiceImpacts = (graph) => {
    const services = graph.nodes || [];
    const edges = graph.edges || [];

    return services.map((service) => {
        const impact = analyzeImpact({
            changedService: service.key,
            edges: edges.map((edge) => ({
                consumer: edge.consumer,
                provider: edge.provider,
            })),
        });

        const impactedServices = impact.impactedServices.map((item) => {
            const impactedService = services.find(
                (candidate) => candidate.key === item.service
            );

            const fanIn = edges.filter(
                (edge) => edge.provider === item.service
            ).length;

            const risk = calculateRiskScore({
                fanIn,
                depth: item.depth,
                isCritical: false,
                hasTests: impactedService?.hasTests ?? false,
            });

            return {
                ...item,
                risk,
            };
        });

        return {
            changedService: service.key,
            totalImpacted: impact.totalImpacted,
            impactedServices,
        };
    });
};
