
export const calculateRiskScore = ({
    fanIn = 0,
    depth = 0,
    isCritical = false,
    hasTests = true,
}) => {
    const fanInScore = Math.min(fanIn / 5, 1) * 40;
    const depthScore = Math.min(depth / 5, 1) * 20;
    const criticalScore = isCritical ? 20 : 0;
    const testScore = hasTests ? 0 : 20;

    const score = Math.round(
        fanInScore +
        depthScore +
        criticalScore +
        testScore
    );

    let riskLevel = "low";

    if (score >= 70) riskLevel = "critical";
    else if (score >= 50) riskLevel = "high";
    else if (score >= 30) riskLevel = "medium";

    return {
        score,
        riskLevel,
        factors: {
            fanIn,
            depth,
            isCritical,
            hasTests,
        },
    };
};
