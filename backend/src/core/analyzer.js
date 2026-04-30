const detector = require('./detector');
const aiEngine = require('./aiEngine');

function determineThreatLevel(score) {
  if (score >= 85) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

function computeThreatScore(detectionResult, anomalyResult) {
  const detectionWeight = 0.6;
  const anomalyWeight = 0.4;
  const detectionScore = detectionResult.threatScore || 0;
  const anomalyScore = anomalyResult.anomalyScore || 0;
  return Math.min(Math.round(detectionScore * detectionWeight + anomalyScore * anomalyWeight), 100);
}

function analyzeThreats(detectionResults, config = {}) {
  const aiEnabled = config.aiDetectionEnabled !== false;
  const results = [];

  for (const det of detectionResults) {
    let anomalyResult = { anomalyScore: 0, isAnomalous: false, factors: {} };

    if (aiEnabled) {
      anomalyResult = aiEngine.analyzeIP({
        ip: det.ip,
        connections: det.connections,
        synCount: det.synCount,
        uniquePorts: det.uniquePorts,
        states: det.states,
      }, config);
    }

    const threatScore = computeThreatScore(det, anomalyResult);
    const threatLevel = determineThreatLevel(threatScore);

    const shouldAutoBlock = config.autoBlockEnabled !== false && (
      threatLevel === 'critical' ||
      (anomalyResult.isAnomalous && det.attacks.length > 0)
    );

    results.push({
      ip: det.ip,
      connections: det.connections,
      synCount: det.synCount,
      uniquePorts: det.uniquePorts,
      attacks: det.attacks,
      states: det.states,
      anomalyScore: anomalyResult.anomalyScore,
      isAnomalous: anomalyResult.isAnomalous,
      anomalyFactors: anomalyResult.factors,
      threatScore,
      threatLevel,
      shouldAutoBlock,
      timestamp: Date.now(),
    });
  }

  return results.sort((a, b) => b.threatScore - a.threatScore);
}

function getGlobalStats(threatResults, blockedCount = 0) {
  const totalIPs = threatResults.length;
  const criticalCount = threatResults.filter((r) => r.threatLevel === 'critical').length;
  const highCount = threatResults.filter((r) => r.threatLevel === 'high').length;
  const mediumCount = threatResults.filter((r) => r.threatLevel === 'medium').length;
  const lowCount = threatResults.filter((r) => r.threatLevel === 'low').length;

  const avgAnomaly = totalIPs > 0
    ? Math.round(threatResults.reduce((sum, r) => sum + r.anomalyScore, 0) / totalIPs)
    : 0;

  const globalThreatScore = totalIPs > 0
    ? Math.min(Math.round(threatResults.reduce((sum, r) => sum + r.threatScore, 0) / totalIPs), 100)
    : 0;

  return {
    totalIPs,
    totalConnections: threatResults.reduce((sum, r) => sum + r.connections, 0),
    blockedIPs: blockedCount,
    criticalCount,
    highCount,
    mediumCount,
    lowCount,
    avgAnomalyScore: avgAnomaly,
    globalThreatScore,
    globalThreatLevel: determineThreatLevel(globalThreatScore),
    timestamp: Date.now(),
  };
}

module.exports = {
  analyzeThreats,
  getGlobalStats,
  determineThreatLevel,
  computeThreatScore,
};
